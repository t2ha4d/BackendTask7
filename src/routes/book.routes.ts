import { Router } from "express";
import * as bookController from "../controllers/book.controller";

// Connect each URL + HTTP method to a controller function
const router = Router();

router.get("/", bookController.getBooks);
router.get("/:id", bookController.getBook);
router.post("/", bookController.createBook);
router.patch("/:id", bookController.updateBook);
router.delete("/:id", bookController.deleteBook);

export default router;
