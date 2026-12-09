require("dotenv").config();
const express=require("express");
const cors = require("cors");
const cookie_parser = require("cookie-parser");

const connectDB = require("./config/db");
const auth_routes = require("./routes/auth.routes");
const task_routes = require("./routes/task.routes");
const admin_routes = require("./routes/admin.routes");

const app=express();

const allowedOrigins = [
    "http://localhost:5173",
    "https://pulseworks-ai-client-pa47.netlify.app"
];

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.use(cookie_parser());

app.use("/api/auth",auth_routes);
app.use("/api/tasks",task_routes);
app.use("/api/admin",admin_routes);

app.get("/",(req,res)=>{
  res.status(200).json({
    message:"Authentication API is running"
  });
});

const PORT = Number(process.env.PORT) || 3000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});