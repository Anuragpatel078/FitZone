import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },
    role: {
      type: String,
      enum: ["owner", "user"],
      required: true,
      default: "user",
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },
    profileImage: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: function defaultEmailVerificationStatus() {
        return this.emailVerified === true;
      },
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
    lockUntil: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (document, returnedObject) => {
        delete returnedObject.password;
        delete returnedObject.emailVerificationTokenHash;
        delete returnedObject.emailVerificationExpires;
        delete returnedObject.passwordResetTokenHash;
        delete returnedObject.passwordResetExpiresAt;
        delete returnedObject.tokenVersion;
        delete returnedObject.failedLoginAttempts;
        delete returnedObject.lockUntil;
        return returnedObject;
      },
    },
  }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index(
  { passwordResetTokenHash: 1 },
  { unique: true, sparse: true }
);
userSchema.index(
  { emailVerificationTokenHash: 1 },
  { unique: true, sparse: true }
);
userSchema.index({ lockUntil: 1 }, { sparse: true });

const User = mongoose.model("User", userSchema);

export default User;
