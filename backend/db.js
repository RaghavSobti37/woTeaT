const { Sequelize } = require('sequelize');
const pg = require('pg');
const pgvector = require('pgvector/sequelize');
require('pg-hstore');
require('dotenv').config();

const DATABASE_URL = process.env.POSTGRES_URL || process.env.POSTGRES_URI;
if (!DATABASE_URL && process.env.NODE_ENV === 'production') {
  // Fail closed: never fall back to the local development database in production.
  throw new Error('POSTGRES_URL is not set');
}

const sequelize = new Sequelize(DATABASE_URL || 'postgres://postgres:password@localhost:5432/woteat', {
  dialect: 'postgres',
  dialectModule: pg,
  logging: false,
  dialectOptions: DATABASE_URL ? {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  } : {}
});

// Register pgvector support
pgvector.registerType(Sequelize);

module.exports = sequelize;
