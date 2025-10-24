"use strict";

const fs = require("fs");
const path = require("path");
const process = require("process");

const Sequelize = require("sequelize");

const basename = path.basename(__filename);
const _env = process.env.NODE_ENV || "development";
const { sequelize } = require(__dirname + "/../config/db.config");
const db = {};

fs.readdirSync(__dirname)
  .filter((file) => {
    return (
      file.indexOf(".") !== 0 &&
      file !== basename &&
      file.slice(-3) === ".js" &&
      file.indexOf(".test.js") === -1 &&

      file !== "mobile_logs.model.js" && // Exclude DynamoDB models
      file !== "request_logs.model.js" // Exclude DynamoDB models
    );
  })
  .forEach((file) => {
    const model = require(path.join(__dirname, file))(
      sequelize,
      Sequelize.DataTypes,
    );
    db[model.name] = model;
  });

Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
