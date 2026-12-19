import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { DataSource } from 'typeorm';
import {
  RecordViewEventInput,
  ViewEventFilters,
  ViewEntityType,
  validateRecordViewEvent,
  validatePositiveInteger,
  validatePresenceVisitorId,
  validateStatsFilters,
  validateViewEventFilters,
  validateViewSource,
} from './view-event.validation';

interface ViewEventRow {
  viewEventId: string;
  entityType: ViewEntityType;
  entityId: string;
  entityName: string;
  visitorId: string | null;
  sessionId: string | null;
  userId: string | null;
  pageUrl: string | null;
  referrerUrl: string | null;
  source: string | null;
  viewedAt: Date | string;
}

interface EntityTotalRow {
  entityType: ViewEntityType;
  entityId: string | number;
  entityName: string;
  views: string | number;
  uniqueVisitors: string | number;
}

interface InsertResult {
  insertId: string | number;
}

interface HourlyPresenceRow {
  hour: string | number;
  activeVisitors: string | number;
}

interface HourlyPresenceRangeRow extends HourlyPresenceRow {
  date: string;
}

const ENTITY_EXISTS_SQL: Record<ViewEntityType, string> = {
  category: 'SELECT 1 FROM tbl_category WHERE id = ? LIMIT 1',
  brand: 'SELECT 1 FROM tbl_brands WHERE brand_id = ? AND deleted_at IS NULL LIMIT 1',
  product: 'SELECT 1 FROM tbl_product WHERE id = ? LIMIT 1',
};

const CATALOG_JOINS = `
  LEFT JOIN tbl_product p ON e.entity_type = 'product' AND p.id = e.entity_id
  LEFT JOIN tbl_category c ON e.entity_type = 'category' AND c.id = e.entity_id
  LEFT JOIN tbl_brands b ON e.entity_type = 'brand' AND b.brand_id = e.entity_id
`;
const ENTITY_NAME = "COALESCE(p.name, c.name, b.name, CONCAT(e.entity_type, ' #', e.entity_id))";

@Injectable()
export class CmsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CmsService.name);
  private presenceSnapshotTimer?: NodeJS.Timeout;
  private presenceSnapshotInProgress = false;

  constructor(private readonly dataSource: DataSource) {}

  onModuleInit() {
    void this.captureHourlyPresenceSnapshot();
    this.presenceSnapshotTimer = setInterval(() => {
      void this.captureHourlyPresenceSnapshot();
    }, 30_000);
  }

  onModuleDestroy() {
    if (this.presenceSnapshotTimer) clearInterval(this.presenceSnapshotTimer);
  }

  async recordPresenceHeartbeat(visitorId: string, source = 'unknown') {
    const validatedVisitorId = validatePresenceVisitorId(visitorId);
    const validatedSource = validateViewSource(source);
    await this.dataSource.query(
      `INSERT INTO tbl_online_presence (visitor_id, source, last_seen)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE last_seen = CURRENT_TIMESTAMP, source = VALUES(source)`,
      [validatedVisitorId, validatedSource],
    );
    return { recorded: true };
  }

  async getOnlinePresence() {
    await this.dataSource.query(
      `DELETE FROM tbl_online_presence
       WHERE last_seen < NOW() - INTERVAL 1 DAY
       ORDER BY last_seen
       LIMIT 1000`,
    );
    const rows: Array<{ source: string; activeVisitors: string | number }> = await this.dataSource.query(
      `SELECT COALESCE(source, 'unknown') AS source, COUNT(*) AS activeVisitors
       FROM tbl_online_presence
       WHERE last_seen >= NOW() - INTERVAL 2 MINUTE
       GROUP BY COALESCE(source, 'unknown')`,
    );
    const sources = rows.map((row) => ({
      source: String(row.source),
      activeVisitors: Number(row.activeVisitors),
    }));
    return {
      activeVisitors: sources.reduce((total, row) => total + row.activeVisitors, 0),
      sources,
    };
  }

  async getHourlyPresence(date: string) {
    this.validatePresenceDate(date);

    const rows: HourlyPresenceRow[] = await this.dataSource.query(
      `SELECT snapshot_hour AS hour, active_visitors AS activeVisitors
       FROM tbl_online_presence_hourly
       WHERE snapshot_date = ?
       ORDER BY snapshot_hour`,
      [date],
    );
    return {
      date,
      samples: rows.map((row) => ({
        hour: Number(row.hour),
        activeVisitors: Number(row.activeVisitors),
      })),
    };
  }

  async getHourlyPresenceRange(from: string, to: string) {
    this.validatePresenceDate(from, 'from');
    this.validatePresenceDate(to, 'to');
    if (from > to) {
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: 'from must be earlier than or equal to to' });
    }

    const rows: HourlyPresenceRangeRow[] = await this.dataSource.query(
      `SELECT DATE_FORMAT(snapshot_date, '%Y-%m-%d') AS date, snapshot_hour AS hour, active_visitors AS activeVisitors
       FROM tbl_online_presence_hourly
       WHERE snapshot_date BETWEEN ? AND ?
       ORDER BY snapshot_date, snapshot_hour`,
      [from, to],
    );
    return {
      from,
      to,
      samples: rows.map((row) => ({
        date: row.date,
        hour: Number(row.hour),
        activeVisitors: Number(row.activeVisitors),
      })),
    };
  }

  private validatePresenceDate(date: string, fieldName = 'date') {
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: `${fieldName} must be a valid YYYY-MM-DD date` });
    }
  }

  private async recordHourlyPresenceSnapshot() {
    await this.dataSource.query(
      `INSERT INTO tbl_online_presence_hourly (snapshot_date, snapshot_hour, active_visitors)
       SELECT DATE(current_sample.hour_bucket), HOUR(current_sample.hour_bucket), current_sample.active_visitors
       FROM (
         SELECT
           DATE_FORMAT(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+07:00'), '%Y-%m-%d %H:00:00') AS hour_bucket,
           (SELECT COUNT(*) FROM tbl_online_presence WHERE last_seen >= NOW() - INTERVAL 2 MINUTE) AS active_visitors
       ) AS current_sample
       ON DUPLICATE KEY UPDATE active_visitors = GREATEST(tbl_online_presence_hourly.active_visitors, VALUES(active_visitors))`,
    );
  }

  private async captureHourlyPresenceSnapshot() {
    if (this.presenceSnapshotInProgress) return;
    this.presenceSnapshotInProgress = true;
    try {
      await this.recordHourlyPresenceSnapshot();
    } catch (error) {
      this.logger.error(
        'Failed to record the hourly online-presence snapshot',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.presenceSnapshotInProgress = false;
    }
  }

  async recordViewEvent(input: Parameters<typeof validateRecordViewEvent>[0]) {
    const event: RecordViewEventInput = validateRecordViewEvent(input);
    const existing = await this.dataSource.query(
      ENTITY_EXISTS_SQL[event.entityType],
      [event.entityId],
    );
    if (!existing.length) {
      throw new RpcException({ code: status.NOT_FOUND, message: 'Entity was not found' });
    }

    const result: InsertResult = await this.dataSource.query(
      `INSERT INTO tbl_view_events
        (entity_type, entity_id, visitor_id, session_id, user_id, page_url, referrer_url, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.entityType,
        event.entityId,
        event.visitorId ?? null,
        event.sessionId ?? null,
        event.userId ?? null,
        event.pageUrl ?? null,
        event.referrerUrl ?? null,
        event.source ?? 'unknown',
      ],
    );
    return { viewEventId: String(result.insertId) };
  }

  async listViewEvents(input: {
    entityType: string;
    entityId: string;
    entitySearch: string;
    from: string;
    to: string;
    visitorId: string;
    sessionId: string;
    userId: string;
    page: number;
    limit: number;
  }) {
    const filters: ViewEventFilters = validateViewEventFilters(input);
    const { where, parameters } = this.where(filters);
    const [countRows, rows]: [Array<{ total: string | number }>, ViewEventRow[]] = await Promise.all([
      this.dataSource.query(
        `SELECT COUNT(*) AS total FROM tbl_view_events e ${CATALOG_JOINS} ${where}`,
        parameters,
      ),
      this.dataSource.query(
        `SELECT
           e.view_event_id AS viewEventId,
           e.entity_type AS entityType,
           e.entity_id AS entityId,
           ${ENTITY_NAME} AS entityName,
           e.visitor_id AS visitorId,
           e.session_id AS sessionId,
           e.user_id AS userId,
e.page_url AS pageUrl,
            e.referrer_url AS referrerUrl,
            e.source AS source,
            DATE_FORMAT(
             CONVERT_TZ(e.viewed_at, @@session.time_zone, '+00:00'),
             '%Y-%m-%dT%H:%i:%s.000Z'
           ) AS viewedAt
         FROM tbl_view_events e
         ${CATALOG_JOINS}
         ${where}
         ORDER BY e.viewed_at DESC, e.view_event_id DESC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, (filters.page - 1) * filters.limit],
      ),
    ]);

    return {
      items: rows.map((row) => ({
        viewEventId: String(row.viewEventId),
        entityType: row.entityType,
        entityId: String(row.entityId),
        entityName: row.entityName,
        visitorId: row.visitorId ?? '',
        sessionId: row.sessionId ?? '',
        userId: row.userId ?? '',
        pageUrl: row.pageUrl ?? '',
        referrerUrl: row.referrerUrl ?? '',
        source: row.source ?? 'unknown',
        viewedAt: this.toIsoDate(row.viewedAt),
      })),
      total: String(countRows[0]?.total ?? '0'),
      page: filters.page,
      limit: filters.limit,
    };
  }

  async getViewEventStats(input: { entityType: string; from: string; to: string }) {
    const filters = validateStatsFilters(input);
    const { where, parameters } = this.where(filters);
    const totals = await this.dataSource.query(
      `SELECT COUNT(*) AS totalViews, COUNT(DISTINCT e.visitor_id) AS uniqueVisitors
       FROM tbl_view_events e ${where}`,
      parameters,
    );
    const dailyViews: Array<{ date: string; views: string | number }> = await this.dataSource.query(
      `SELECT DATE_FORMAT(MIN(e.viewed_at), '%Y-%m-%d') AS date, COUNT(*) AS views
       FROM tbl_view_events e ${where}
       GROUP BY DATE(e.viewed_at)
       ORDER BY DATE(e.viewed_at) ASC`,
      parameters,
    );
    const types = filters.entityType
      ? [filters.entityType]
      : (['product', 'brand', 'category'] as const);
    const topEntityRows: EntityTotalRow[][] = await Promise.all(types.map((entityType) =>
      this.dataSource.query(
        `SELECT
           e.entity_type AS entityType,
           e.entity_id AS entityId,
           ${ENTITY_NAME} AS entityName,
           COUNT(*) AS views,
           COUNT(DISTINCT e.visitor_id) AS uniqueVisitors
         FROM tbl_view_events e
         ${CATALOG_JOINS}
         ${where}${where ? ' AND' : ' WHERE'} e.entity_type = ?
         GROUP BY e.entity_type, e.entity_id, p.name, c.name, b.name
         ORDER BY views DESC, e.entity_id ASC
         LIMIT 10`,
        [...parameters, entityType],
      ),
    ));
    const topEntities = topEntityRows.flat().map((row) => ({
      entityType: row.entityType,
      entityId: String(row.entityId),
      entityName: row.entityName,
      views: String(row.views),
      uniqueVisitors: String(row.uniqueVisitors),
    }));

    return {
      totalViews: String(totals[0]?.totalViews ?? '0'),
      uniqueVisitors: String(totals[0]?.uniqueVisitors ?? '0'),
      topEntities,
      dailyViews: dailyViews.map((row) => ({
        date: String(row.date),
        views: String(row.views),
      })),
    };
  }

  async listViewEventEntityTotals(input: {
    entityType: string;
    from: string;
    to: string;
    page: number;
    limit: number;
  }) {
    const filters = validateStatsFilters(input);
    const page = validatePositiveInteger(input.page || 1, 'page', 1000000);
    const limit = validatePositiveInteger(input.limit || 25, 'limit', 100);
    const { where, parameters } = this.where(filters);
    const [countRows, rows]: [Array<{ total: string | number }>, EntityTotalRow[]] = await Promise.all([
      this.dataSource.query(
        `SELECT COUNT(*) AS total
         FROM (
           SELECT e.entity_type, e.entity_id
           FROM tbl_view_events e ${where}
           GROUP BY e.entity_type, e.entity_id
         ) AS grouped_entities`,
        parameters,
      ),
      this.dataSource.query(
        `SELECT
           e.entity_type AS entityType,
           e.entity_id AS entityId,
           ${ENTITY_NAME} AS entityName,
           COUNT(*) AS views,
           COUNT(DISTINCT e.visitor_id) AS uniqueVisitors
         FROM tbl_view_events e
         ${CATALOG_JOINS}
         ${where}
         GROUP BY e.entity_type, e.entity_id, p.name, c.name, b.name
         ORDER BY views DESC, e.entity_type ASC, e.entity_id ASC
         LIMIT ? OFFSET ?`,
        [...parameters, limit, (page - 1) * limit],
      ),
    ]);

    return {
      items: rows.map((row) => ({
        entityType: row.entityType,
        entityId: String(row.entityId),
        entityName: row.entityName,
        views: String(row.views),
        uniqueVisitors: String(row.uniqueVisitors),
      })),
      total: String(countRows[0]?.total ?? '0'),
      page,
      limit,
    };
  }

  private where(filters: Partial<ViewEventFilters>) {
    const clauses: string[] = [];
    const parameters: Array<string | number> = [];
    if (filters.entityType) {
      clauses.push('e.entity_type = ?');
      parameters.push(filters.entityType);
    }
    if (filters.entityId) {
      clauses.push('e.entity_id = ?');
      parameters.push(filters.entityId);
    }
    if (filters.visitorId) {
      clauses.push('e.visitor_id = ?');
      parameters.push(filters.visitorId);
    }
    if (filters.sessionId) {
      clauses.push('e.session_id = ?');
      parameters.push(filters.sessionId);
    }
    if (filters.userId) {
      clauses.push('e.user_id = ?');
      parameters.push(filters.userId);
    }
    if (filters.from) {
      clauses.push("e.viewed_at >= CONVERT_TZ(?, '+00:00', @@session.time_zone)");
      parameters.push(filters.from);
    }
    if (filters.to) {
      clauses.push("e.viewed_at <= CONVERT_TZ(?, '+00:00', @@session.time_zone)");
      parameters.push(filters.to);
    }
    if (filters.entitySearch) {
      const search = filters.entitySearch.replace(/[!%_]/g, '!$&');
      clauses.push(`${ENTITY_NAME} LIKE ? ESCAPE '!'`);
      parameters.push(`%${search}%`);
    }
    return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', parameters };
  }

  private toIsoDate(value: Date | string): string {
    if (typeof value === 'string' && value.endsWith('Z')) return value;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new Error('Database returned an invalid view timestamp');
    }
    return date.toISOString();
  }
}
