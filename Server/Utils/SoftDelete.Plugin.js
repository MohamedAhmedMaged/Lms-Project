import mongoose from "mongoose";

export const SoftDeletePlugin = (schema) => {
  // Add deletedAt field to schema
  schema.add({
    deletedAt: {
      type: Date,
      default: null,
    },
  });

  // Add virtual property to check if document is deleted
  schema.virtual("isDeleted").get(function () {
    return this.deletedAt !== null;
  });

  // Instance method to soft delete
  schema.methods.softDelete = async function () {
    this.deletedAt = new Date();
    return this.save();
  };

  // Instance method to restore
  schema.methods.restore = async function () {
    this.deletedAt = null;
    return this.save();
  };

  // Static method to find only active documents
  schema.statics.findActive = function (filter = {}) {
    return this.find({
      ...filter,
      deletedAt: null,
    });
  };

  // Static method to find only deleted documents
  schema.statics.findDeleted = function (filter = {}) {
    return this.find({
      ...filter,
      deletedAt: { $ne: null },
    });
  };

  // Static method to soft delete by ID
  schema.statics.softDeleteById = async function (id) {
    const doc = await this.findById(id);
    if (!doc) return null;
    return doc.softDelete();
  };

  // Static method to restore by ID
  schema.statics.restoreById = async function (id) {
    const doc = await this.findOne({ _id: id, deletedAt: { $ne: null } });
    if (!doc) return null;
    return doc.restore();
  };

  // Query middleware to filter out deleted documents by default
  const filterDeleted = function (next) {
    const options = this.getOptions ? this.getOptions() : {};
    if (!options.includeDeleted) {
      this.where({ deletedAt: null });
    }
    next();
  };

  // Apply middleware to common query operations
  schema.pre("find", filterDeleted);
  schema.pre("findOne", filterDeleted);
  schema.pre("findOneAndUpdate", filterDeleted);
  schema.pre("countDocuments", filterDeleted);
  schema.pre("updateMany", filterDeleted);
};
