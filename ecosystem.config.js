module.exports = {
  apps: [
    {
      name: 'APP DEMO', // App name
      script: './server.js', // Main entry point
      instances: 'max', // Use all CPU cores
      exec_mode: 'cluster', // Cluster mode

      // Default environment (dev/test)
      env: {
        NODE_ENV: process.env.NODE_ENV || 'development',
        PORT: process.env.PORT || 5000,
      },

      // Development environment
      env_development: {
        NODE_ENV: 'development',
        PORT: process.env.PORT || 5000,
      },

      // Production environment - PM2 will load from .env file automatically
      env_production: {
        NODE_ENV: process.env.NODE_ENV || 'production',
        PORT: process.env.PORT || 5000,
      },

      // Environment file for production
      env_file: '.env',

      // Logging
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

      // Restart rules
      max_restarts: 10,
      min_uptime: '10s',
      max_memory_restart: '500M',

      // File watching (disabled in prod)
      watch: false,
      ignore_watch: ['node_modules', 'logs', '.git', '*.log'],

      // Advanced options
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 8000,
      autorestart: true,
      merge_logs: true,
      time: true,
    },
  ],
};
