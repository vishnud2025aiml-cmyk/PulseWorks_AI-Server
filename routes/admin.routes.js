const express=require("express");
const router=express.Router();

const admin_controller=require("../controller/admin.controller");
const auth_middleware=require("../middleware/auth.middleware");
const role_middleware=require("../middleware/role.middleware");

router.get("/users",auth_middleware,role_middleware(["admin"]),admin_controller.list_users);

module.exports=router;
