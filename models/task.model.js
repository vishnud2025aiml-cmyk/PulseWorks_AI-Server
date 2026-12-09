const mongoose=require("mongoose");

const attachment_schema=new mongoose.Schema({
    publicId:{type:String,required:true},
    originalName:{type:String,required:true},
    contentType:{type:String,enum:["image/png","image/jpeg"],required:true},
    size:{type:Number,required:true}
});

const task_schema=new mongoose.Schema({
    owner:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true},
    title:{type:String,required:true,trim:true,minlength:3,maxlength:120},
    description:{type:String,default:""},
    status:{type:String,enum:["todo","doing","done"],default:"todo"},
    priority:{type:String,enum:["low","medium","high","urgent"],default:"medium"},
    dueDate:{type:Date,default:null},
    attachments:[attachment_schema]
},{
    timestamps:true
});

module.exports=mongoose.model("Task",task_schema);
