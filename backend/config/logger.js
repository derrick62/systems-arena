const pino = require('pino');

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

const transport = !isProd && !isTest
  ? { target: 'pino-pretty', options: { colorize: true } }
  : undefined;

const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? 'silent' : 'info'),
  timestamp: pino.stdTimeFunctions.isoTime,
  transport,
});

module.exports = logger;
