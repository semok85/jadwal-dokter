/** @type {import('next').NextConfig} */
const nextConfig = {
  // better-sqlite3 adalah native module, jangan dibundle oleh webpack/turbopack
  serverExternalPackages: ["better-sqlite3"],
};

module.exports = nextConfig;
