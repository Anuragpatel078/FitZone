import { Router } from "express";
import ApiResponse from "../../utils/ApiResponse.js";

const router = Router();

router.get("/", (req, res) => {
  res.status(200).json(
    new ApiResponse(
      200,
      { timestamp: new Date().toISOString() },
      "FITZONE API is running successfully!"
    )
  );
});

export default router;
