"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const dataSource = new typeorm_1.DataSource({
    type: 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    username: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'commercial',
});
async function addTimeAvailableColumn() {
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    try {
        const rows = await queryRunner.query(`
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'tbl_product'
          AND column_name = 'timeAvailable'
        LIMIT 1
      `);
        if (rows.length > 0) {
            console.log('Column timeAvailable already exists');
            return;
        }
        await queryRunner.query(`
        ALTER TABLE tbl_product
        ADD COLUMN timeAvailable INT UNSIGNED NOT NULL DEFAULT 0 AFTER moq
      `);
        console.log('Column timeAvailable added successfully');
    }
    finally {
        await queryRunner.release();
        await dataSource.destroy();
    }
}
void addTimeAvailableColumn().catch((error) => {
    console.error('Failed to add timeAvailable column:', error);
    process.exitCode = 1;
});
//# sourceMappingURL=migration-add-time-available.js.map