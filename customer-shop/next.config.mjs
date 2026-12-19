/** @type {import('next').NextConfig} */
const gatewayUrl = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:4000';
const gatewayHostname = new URL(gatewayUrl).hostname.toLowerCase();
const isLocalGateway = ['localhost', '::1', '0.0.0.0'].includes(gatewayHostname)
  || /^127(?:\.\d{1,3}){3}$/.test(gatewayHostname);

if (process.env.NODE_ENV === 'production' && isLocalGateway) {
  throw new Error(
    'Production builds must set NEXT_PUBLIC_GATEWAY_URL to a publicly reachable API URL; localhost cannot be used by website visitors.',
  );
}

const nextConfig = {};

export default nextConfig;
