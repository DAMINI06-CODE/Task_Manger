"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
dotenv_1.default.config();
const app = (0, express_1.default)();
const prisma = new client_1.PrismaClient();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
const port = Number(process.env.PORT) || 4000;
// Health check
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});
// Task schema for validation
const createTaskSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().default(""),
    status: zod_1.z.enum(["todo", "in_progress", "done"]).optional().default("todo"),
});
const updateTaskSchema = createTaskSchema.partial();
// CRUD routes
app.get("/api/tasks", async (_req, res) => {
    const tasks = await prisma.task.findMany({ orderBy: { createdAt: "desc" } });
    res.json(tasks);
});
app.get("/api/tasks/:id", async (req, res) => {
    const id = Number(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task)
        return res.status(404).json({ message: "Task not found" });
    res.json(task);
});
app.post("/api/tasks", async (req, res) => {
    const parse = createTaskSchema.safeParse(req.body);
    if (!parse.success)
        return res.status(400).json({ errors: parse.error.flatten() });
    const task = await prisma.task.create({ data: parse.data });
    res.status(201).json(task);
});
app.put("/api/tasks/:id", async (req, res) => {
    const id = Number(req.params.id);
    const parse = updateTaskSchema.safeParse(req.body);
    if (!parse.success)
        return res.status(400).json({ errors: parse.error.flatten() });
    try {
        const task = await prisma.task.update({ where: { id }, data: parse.data });
        res.json(task);
    }
    catch (error) {
        res.status(404).json({ message: "Task not found" });
    }
});
app.delete("/api/tasks/:id", async (req, res) => {
    const id = Number(req.params.id);
    try {
        await prisma.task.delete({ where: { id } });
        res.status(204).send();
    }
    catch (error) {
        res.status(404).json({ message: "Task not found" });
    }
});
app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
});
