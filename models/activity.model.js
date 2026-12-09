const mongoose=require("mongoose");

const activity_schema=new mongoose.Schema({
    owner:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true},
    task:{type:mongoose.Schema.Types.ObjectId,ref:"Task"},
    taskTitle:{type:String,required:true},
    action:{type:String,enum:["created","updated","deleted","attachment_added","attachment_removed"],required:true},
    message:{type:String,required:true}
},{
    timestamps:true
});

activity_schema.index({owner:1,createdAt:-1});

module.exports=mongoose.model("Activity",activity_schema);
