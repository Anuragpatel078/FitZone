import mongoose from "mongoose";

const normalizeAttendanceDate = (value) => {
  if (value === undefined || value === null) {
    return value;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
};

const attendanceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },
    gym: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Gym",
      required: [true, "Gym is required"],
      index: true,
    },
    checkIn: {
      type: Date,
      required: [true, "Check-in time is required"],
    },
    checkOut: {
      type: Date,
      validate: {
        validator: function validateCheckOut(value) {
          return !value || value > this.checkIn;
        },
        message: "Check-out time must be after check-in time",
      },
    },
    attendanceDate: {
      type: Date,
      required: [true, "Attendance date is required"],
      set: normalizeAttendanceDate,
    },
    method: {
      type: String,
      enum: ["QR", "manual"],
      required: true,
      default: "manual",
    },
  },
  { timestamps: true }
);

attendanceSchema.index(
  { user: 1, gym: 1, attendanceDate: 1 },
  { unique: true }
);
attendanceSchema.index({ gym: 1, attendanceDate: -1 });

const Attendance = mongoose.model("Attendance", attendanceSchema);

export default Attendance;
