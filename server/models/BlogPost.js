const mongoose = require("mongoose");

const blogPostSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ["autogeneratic", "manual"],
      default: "autogeneratic",
      index: true,
    },
    externalId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    excerpt: {
      type: String,
      default: "",
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["published", "draft"],
      required: true,
      default: "draft",
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },
    featuredImage: {
      type: String,
      default: null,
    },
    featuredImageAlt: {
      type: String,
      default: "",
      trim: true,
    },
    categories: {
      type: [String],
      default: [],
    },
    subcategories: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    author: {
      type: String,
      default: "Team Devinsol",
      trim: true,
    },
    authorMeta: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      keywords: { type: [String], default: [] },
      canonicalUrl: { type: String, default: "" },
      ogImage: { type: String, default: "" },
      noindex: { type: Boolean, default: false },
      extra: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    readTime: {
      type: String,
      default: "5 min read",
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        ret.id = String(ret._id);
        delete ret._id;
      },
    },
  }
);

blogPostSchema.index({ source: 1, createdAt: -1, _id: -1 });
blogPostSchema.index({ status: 1, publishedAt: -1, createdAt: -1 });

module.exports = mongoose.model("BlogPost", blogPostSchema);
