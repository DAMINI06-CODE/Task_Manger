import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

dotenv.config();

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

const port = Number(process.env.PORT) || 4000;

// Root
app.get("/", (_req: Request, res: Response) => {
	res.send("Task Manager API. Try GET /health or /api/tasks");
});

// Health check
app.get("/health", (_req: Request, res: Response) => {
	res.json({ status: "ok" });
});

// Task schema for validation
const createTaskSchema = z.object({
	title: z.string().min(1),
	description: z.string().optional().default(""),
	status: z.enum(["todo", "in_progress", "done"]).optional().default("todo"),
	dueDate: z.string().datetime().optional().nullable(),
});

const updateTaskSchema = createTaskSchema.partial();

// CRUD routes
app.get("/api/tasks", async (_req: Request, res: Response) => {
	const tasks = await prisma.task.findMany({ orderBy: { createdAt: "desc" } });
	res.json(tasks);
});

app.get("/api/tasks/:id", async (req: Request, res: Response) => {
	const id = Number(req.params.id);
	const task = await prisma.task.findUnique({ where: { id } });
	if (!task) return res.status(404).json({ message: "Task not found" });
	res.json(task);
});

app.post("/api/tasks", async (req: Request, res: Response) => {
	const parse = createTaskSchema.safeParse(req.body);
	if (!parse.success) return res.status(400).json({ errors: parse.error.flatten() });
	const { dueDate, ...rest } = parse.data;
	const task = await prisma.task.create({ data: { ...rest, dueDate: dueDate ? new Date(dueDate) : null } });
	res.status(201).json(task);
});

app.put("/api/tasks/:id", async (req: Request, res: Response) => {
	const id = Number(req.params.id);
	const parse = updateTaskSchema.safeParse(req.body);
	if (!parse.success) return res.status(400).json({ errors: parse.error.flatten() });
	try {
		const { dueDate, ...rest } = parse.data as any;
		const task = await prisma.task.update({ where: { id }, data: { ...rest, dueDate: dueDate ? new Date(dueDate) : null } });
		res.json(task);
	} catch (error) {
		res.status(404).json({ message: "Task not found" });
	}
});

app.delete("/api/tasks/:id", async (req: Request, res: Response) => {
	const id = Number(req.params.id);
	try {
		await prisma.task.delete({ where: { id } });
		res.status(204).send();
	} catch (error) {
		res.status(404).json({ message: "Task not found" });
	}
});

app.listen(port, () => {
	console.log(`API listening on http://localhost:${port}`);
});


