const mongoose=require("mongoose");

const user_schema=new mongoose.Schema({
    name:{type:String,required:true},
    email:{type:String,required:true,unique:true},
    password:{type:String,required:true},
    role:{type:String,enum:["admin","user"],default:"user"}
},{
    timestamps:true
});

const User=mongoose.model("User",user_schema);

module.exports=User;