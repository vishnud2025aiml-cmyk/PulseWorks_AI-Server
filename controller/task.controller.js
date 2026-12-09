const mongoose=require("mongoose");
const Activity=require("../models/activity.model");
const Task=require("../models/task.model");
const cloudinary_storage=require("../config/cloudinary");

const statuses=["todo","doing","done"];
const priorities=["low","medium","high","urgent"];

const is_valid_task_id=(id)=>mongoose.Types.ObjectId.isValid(id);

const record_activity=async(owner,task,action,message,task_title=task.title)=>{
    await Activity.create({
        owner,
        task:task ? task._id : undefined,
        taskTitle:task_title,
        action,
        message
    });
};

const valid_due_date=(value)=>{
    if(value===undefined) return {valid:true,value:undefined};
    if(value===null || value==="") return {valid:true,value:null};
    const parsed=new Date(value);
    return Number.isNaN(parsed.getTime())
        ? {valid:false}
        : {valid:true,value:parsed};
};

const get_tasks=async(req,res)=>{
    try{
        const tasks=await Task.find({owner:req.user.user_id})
            .sort({updatedAt:-1})
            .lean();
        res.status(200).json({tasks});
    }catch(error){
        console.error("Failed to load tasks:",error.message);
        res.status(500).json({message:"Unable to load tasks"});
    }
};

const get_task=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        }).lean();
        if(!task) return res.status(404).json({message:"Task not found"});
        res.status(200).json({task});
    }catch(error){
        console.error("Failed to load task:",error.message);
        res.status(500).json({message:"Unable to load task"});
    }
};

const create_task=async(req,res)=>{
    const body=req.body || {};
    const title=typeof body.title==="string" ? body.title.trim() : "";
    const description=typeof body.description==="string" ? body.description : "";
    const status=body.status || "todo";
    const priority=body.priority || "medium";
    const due_date=valid_due_date(body.dueDate);

    if(title.length<3 || title.length>120){
        return res.status(400).json({message:"Task title must be 3 to 120 characters"});
    }
    if(!statuses.includes(status)){
        return res.status(400).json({message:"Invalid task status"});
    }
    if(!priorities.includes(priority)){
        return res.status(400).json({message:"Invalid task priority"});
    }
    if(!due_date.valid){
        return res.status(400).json({message:"Invalid due date"});
    }

    try{
        const task=await Task.create({
            owner:req.user.user_id,
            title,
            description,
            status,
            priority,
            dueDate:due_date.value
        });
        await record_activity(req.user.user_id,task,"created",`Created "${task.title}"`);
        res.status(201).json({task});
    }catch(error){
        console.error("Failed to create task:",error.message);
        res.status(500).json({message:"Unable to create task"});
    }
};

const update_task=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    const body=req.body || {};
    const updates={};
    if(Object.prototype.hasOwnProperty.call(body,"title")){
        const title=typeof body.title==="string" ? body.title.trim() : "";
        if(title.length<3 || title.length>120){
            return res.status(400).json({message:"Task title must be 3 to 120 characters"});
        }
        updates.title=title;
    }
    if(Object.prototype.hasOwnProperty.call(body,"description")){
        if(typeof body.description!=="string"){
            return res.status(400).json({message:"Description must be text"});
        }
        updates.description=body.description;
    }
    if(Object.prototype.hasOwnProperty.call(body,"status")){
        if(!statuses.includes(body.status)){
            return res.status(400).json({message:"Invalid task status"});
        }
        updates.status=body.status;
    }
    if(Object.prototype.hasOwnProperty.call(body,"priority")){
        if(!priorities.includes(body.priority)){
            return res.status(400).json({message:"Invalid task priority"});
        }
        updates.priority=body.priority;
    }
    if(Object.prototype.hasOwnProperty.call(body,"dueDate")){
        const due_date=valid_due_date(body.dueDate);
        if(!due_date.valid){
            return res.status(400).json({message:"Invalid due date"});
        }
        updates.dueDate=due_date.value;
    }
    if(Object.keys(updates).length===0){
        return res.status(400).json({message:"No task changes provided"});
    }

    try{
        const task=await Task.findOneAndUpdate(
            {_id:req.params.taskId,owner:req.user.user_id},
            {$set:updates},
            {returnDocument:"after",runValidators:true}
        );
        if(!task) return res.status(404).json({message:"Task not found"});
        await record_activity(req.user.user_id,task,"updated",`Updated "${task.title}"`);
        res.status(200).json({task});
    }catch(error){
        console.error("Failed to update task:",error.message);
        res.status(500).json({message:"Unable to update task"});
    }
};

const delete_task=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        });
        if(!task) return res.status(404).json({message:"Task not found"});
        const title=task.title;
        const public_ids=task.attachments.map((file)=>file.publicId);
        await cloudinary_storage.delete_images(public_ids);
        await task.deleteOne();
        await Activity.deleteMany({task:task._id});
        await record_activity(req.user.user_id,null,"deleted",`Deleted "${title}"`,title);
        res.status(200).json({message:"Task and attachments deleted"});
    }catch(error){
        console.error("Failed to delete task:",error.message);
        res.status(500).json({
            message:error.code==="CLOUDINARY_CONFIGURATION"
                ? error.message
                : "Unable to completely delete task and attachments"
        });
    }
};

const add_attachments=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    const files=req.files || [];
    if(files.length===0){
        return res.status(400).json({message:"Select at least one PNG or JPG image"});
    }
    let task_saved=false;
    let uploaded_assets=[];
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        });
        if(!task) return res.status(404).json({message:"Task not found"});
        uploaded_assets=await cloudinary_storage.upload_images(files);
        task.attachments.push(...uploaded_assets.map((asset,index)=>({
            publicId:asset.public_id,
            originalName:files[index].originalname,
            contentType:files[index].mimetype,
            size:files[index].size
        })));
        await task.save();
        task_saved=true;
        await record_activity(req.user.user_id,task,"attachment_added",`Added files to "${task.title}"`);
        res.status(201).json({task});
    }catch(error){
        if(!task_saved && uploaded_assets.length){
            try{
                await cloudinary_storage.delete_images(uploaded_assets.map((asset)=>asset.public_id));
            }catch(cleanup_error){
                console.error("Unable to clean failed Cloudinary upload:",cleanup_error.message);
            }
        }
        console.error("Failed to upload task attachments:",error.message);
        res.status(500).json({
            message:error.code==="CLOUDINARY_CONFIGURATION"
                ? error.message
                : "Unable to save task attachments"
        });
    }
};

const delete_attachment=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        });
        if(!task) return res.status(404).json({message:"Task not found"});
        const attachment=task.attachments.id(req.params.attachmentId);
        if(!attachment){
            return res.status(404).json({message:"Attachment not found"});
        }
        const public_id=attachment.publicId;
        await cloudinary_storage.delete_images([public_id]);
        attachment.deleteOne();
        await task.save();
        await record_activity(req.user.user_id,task,"attachment_removed",`Removed a file from "${task.title}"`);
        res.status(200).json({task});
    }catch(error){
        console.error("Failed to remove task attachment:",error.message);
        res.status(500).json({
            message:error.code==="CLOUDINARY_CONFIGURATION"
                ? error.message
                : "Unable to remove attachment"
        });
    }
};

const get_attachment=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        });
        if(!task) return res.status(404).json({message:"Task not found"});
        const attachment=task.attachments.id(req.params.attachmentId);
        if(!attachment) return res.status(404).json({message:"Attachment not found"});
        res.redirect(cloudinary_storage.get_signed_image_url(attachment.publicId));
    }catch(error){
        console.error("Failed to read task attachment:",error.message);
        res.status(500).json({
            message:error.code==="CLOUDINARY_CONFIGURATION"
                ? error.message
                : "Unable to read attachment"
        });
    }
};

const get_activity=async(req,res)=>{
    try{
        const activities=await Activity.find({owner:req.user.user_id})
            .sort({createdAt:-1})
            .limit(10)
            .lean();
        res.status(200).json({activities});
    }catch(error){
        console.error("Failed to load activity:",error.message);
        res.status(500).json({message:"Unable to load activity"});
    }
};

const summarize_task=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        }).lean();
        if(!task) return res.status(404).json({message:"Task not found"});
        const due=task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "not set";
        const files=task.attachments.map((file)=>file.originalName);
        const summary=[
            `${task.title} is ${task.status} with ${task.priority} priority.`,
            task.description || "No description has been added.",
            `Due date: ${due}.`,
            files.length ? `Attachments: ${files.join(", ")}.` : "No attachments."
        ].join(" ");
        res.status(200).json({summary,simulated:true});
    }catch(error){
        console.error("Failed to summarize task:",error.message);
        res.status(500).json({message:"Unable to summarize task"});
    }
};

const ask_documents=async(req,res)=>{
    if(!is_valid_task_id(req.params.taskId)){
        return res.status(400).json({message:"Invalid task ID"});
    }
    const question=typeof req.body?.question==="string" ? req.body.question.trim() : "";
    if(!question){
        return res.status(400).json({message:"Enter a question"});
    }
    try{
        const task=await Task.findOne({
            _id:req.params.taskId,
            owner:req.user.user_id
        }).lean();
        if(!task) return res.status(404).json({message:"Task not found"});
        const sources=task.attachments.map((file)=>({
            name:file.originalName,
            attachmentId:file._id
        }));
        const context=task.description
            ? `The task notes say: "${task.description}".`
            : "There are no task notes to use as text context.";
        const answer=[
            "Demo answer (simulated):",
            context,
            sources.length
                ? `For your question, "${question}", related uploaded image files are: ${sources.map((source)=>source.name).join(", ")}.`
                : "This task has no uploaded image files.",
            "This demo does not inspect image contents; connect an image-capable AI provider for answers based on the actual documents."
        ].join(" ");
        res.status(200).json({question,answer,sources,simulated:true});
    }catch(error){
        console.error("Failed to answer document question:",error.message);
        res.status(500).json({message:"Unable to answer question"});
    }
};

module.exports={
    get_tasks,
    get_task,
    create_task,
    update_task,
    delete_task,
    add_attachments,
    delete_attachment,
    get_attachment,
    get_activity,
    summarize_task,
    ask_documents
};
