const mongoose = require("mongoose");

const globalCache = globalThis.__incidentDeskMongoose || { conn: null, promise: null };
globalThis.__incidentDeskMongoose = globalCache;

async function connectDB(uri) {
  if (mongoose.connection.readyState === 1 && globalCache.conn) {
    return globalCache.conn;
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(uri)
      .then((conn) => {
        globalCache.conn = conn;
        console.log("MongoDB connected");
        return conn;
      })
      .catch((error) => {
        globalCache.promise = null;
        globalCache.conn = null;
        throw error;
      });
  }

  return globalCache.promise;
}

module.exports = { connectDB };
