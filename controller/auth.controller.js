const bcrypt=require("bcrypt");
const User=require("../models/user.model");
const jwt=require("jsonwebtoken");

const register_user=async(req,res)=>{
    try{
        const { name, email, password}=req.body;
        const existing_user=await User.findOne({email});
        if(existing_user){
            return res.status(409).json({
                message:"Email already registered"
            });
        }
        const hashed_password=await bcrypt.hash(password,10);
        const new_user=await User.create({
            name,
            email,
            password:hashed_password
        });
        res.status(201).json({
            message:"registration succesful",
            user:{
                id:new_user._id,
                name:new_user.name,
                email:new_user.email,
                role:new_user.role
            }
        });
    }catch(error){
        console.log("registration error:",error.message);
        res.status(500).json({
            message:"Something went wrong"
        });
    }
}

const login_user=async(req,res,required_role=null)=>{
    try{
        const {email,password}=req.body;
        if(!email || !password){
            return res.status(400).json({
                message:"Email and password are required"
            });
        }
        const existing_user=await User.findOne({email});
        if(!existing_user){
            return res.status(404).json({
                message:"User not found"
            });
        }
        const is_password_valid=await bcrypt.compare(
            password,
            existing_user.password
        );
        if(!is_password_valid){
            return res.status(401).json({
                message:"Invalid password"
            });
        }
        if(required_role && existing_user.role!==required_role){
            return res.status(403).json({
                message:`This account does not have ${required_role} access`
            });
        }
        const token=jwt.sign(
            {
            user_id:existing_user._id,
            role:existing_user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn:"1d"
            }
        );
        res.cookie("token",token,{
            httpOnly:true,
            secure:process.env.NODE_ENV==="production",
            sameSite:process.env.NODE_ENV==="production" ? "none" : "lax",
            maxAge:24*60*60*1000
        });
        res.status(200).json({
            message:"Login successful",
            user:{
                id:existing_user._id,
                name:existing_user.name,
                email:existing_user.email,
                role:existing_user.role
            }
        });
    }catch(error){
        console.log("Login Error:",error.message);
        res.status(500).json({
            message:"Something went wrong"
        });
    }
};

const logout_user=(req,res)=>{
    res.clearCookie("token",{
        httpOnly:true,
        secure:process.env.NODE_ENV==="production",
        sameSite:process.env.NODE_ENV==="production" ? "none" : "lax"
    });
    res.status(200).json({message:"Logout successful"});
};

const get_current_user=async(req,res)=>{
    try{
        const user=await User.findById(req.user.user_id).select("name email role");
        if(!user){
            return res.status(401).json({message:"User account no longer exists"});
        }
        res.status(200).json({
            user:{
                id:user._id,
                name:user.name,
                email:user.email,
                role:user.role
            }
        });
    }catch(error){
        console.error("Failed to load profile:",error.message);
        res.status(500).json({message:"Unable to load profile"});
    }
};

module.exports={register_user,login_user,logout_user,get_current_user};