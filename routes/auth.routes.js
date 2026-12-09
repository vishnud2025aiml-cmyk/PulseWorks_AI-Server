
const express=require("express");
const router=express.Router();

const {
    register_user,
    login_user,
    logout_user,
    get_current_user
}=require("../controller/auth.controller");
const auth_middleware=require("../middleware/auth.middleware");

router.post("/register",register_user);
router.post("/login",login_user);
router.post("/login/admin",(req,res)=>login_user(req,res,"admin"));
router.post("/login/user",(req,res)=>login_user(req,res,"user"));
router.post("/logout",logout_user);
router.get("/me",auth_middleware,get_current_user);

module.exports=router;
