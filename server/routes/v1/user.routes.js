import { Router } from "express";
import ApiResponse from "../../utils/ApiResponse.js";

const router = Router();

router.all("/", (req, res) => {
  res.status(501).json(
    new ApiResponse(501, null, "User routes are not implemented yet.")
  );
});

export default router;
