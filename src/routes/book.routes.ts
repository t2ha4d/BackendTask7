import { Router } from "express";
import * as bookController from "../controllers/book.controller";
import { authenticate, authorize } from "../middlewares/auth";

// Connect each URL + HTTP method to a controller function
const router = Router();

// Every book endpoint needs a valid access token (guest -> 401)
router.use(authenticate);

// USER and ADMIN can read books
router.get("/", authorize("USER", "ADMIN"), bookController.getBooks);
router.get("/:id", authorize("USER", "ADMIN"), bookController.getBook);

// Only ADMIN can change books (USER -> 403)
router.post("/", authorize("ADMIN"), bookController.createBook);
router.patch("/:id", authorize("ADMIN"), bookController.updateBook);
router.delete("/:id", authorize("ADMIN"), bookController.deleteBook);

export default router;
