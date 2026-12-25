import mongoose from "mongoose";

// Cache the Mongoose connection across warm serverless invocations (Vercel)
const cached = (globalThis.__eduplatformMongoose ??= {
  conn: null,
  promise: null,
});

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    if (!process.env.DB_URI) {
      throw new Error("DB_URI environment variable is not set");
    }

    cached.promise = mongoose
      .connect(process.env.DB_URI, {
        bufferCommands: false,
      })
      .then((m) => {
        console.log(`MongoDB Connected: ${m.connection.host}`);
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
};

// Graceful shutdown for long-running Node hosts (Render, Railway, local)
if (!process.env.VERCEL) {
  mongoose.connection.on("error", (err) => {
    console.error(`MongoDB connection error: ${err}`);
  });

  mongoose.connection.on("disconnected", () => {
    console.log("MongoDB disconnected");
  });

  process.on("SIGINT", async () => {
    await mongoose.connection.close();
    console.log("MongoDB connection closed through app termination");
    process.exit(0);
  });
}

export { connectDB };
export default connectDB;
