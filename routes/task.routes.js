const express=require("express");
const multer=require("multer");
const router=express.Router();

const auth_middleware=require("../middleware/auth.middleware");
const task_controller=require("../controller/task.controller");

const upload=multer({
    storage:multer.memoryStorage(),
    limits:{fileSize:5*1024*1024,files:10},
    fileFilter:(req,file,callback)=>{
        const extension=file.originalname.toLowerCase().split(".").pop();
        const valid_extension=["png","jpg","jpeg"].includes(extension);
        const valid_type=["image/png","image/jpeg"].includes(file.mimetype);
        if(!valid_extension || !valid_type){
            return callback(new Error("Only PNG and JPG images are supported"));
        }
        callback(null,true);
    }
});

const parse_uploads=(req,res,next)=>{
    upload.array("files",10)(req,res,(error)=>{
        if(error){
            const status=error.code==="LIMIT_FILE_SIZE" ? 413 : 400;
            return res.status(status).json({message:error.message});
        }
        next();
    });
};

const verify_image_contents=async(req,res,next)=>{
    try{
        for(const file of req.files || []){
            const header=file.buffer.subarray(0,8);
            const is_png=header.equals(Buffer.from([137,80,78,71,13,10,26,10]));
            const is_jpeg=header[0]===255 && header[1]===216 && header[2]===255;
            if((file.mimetype==="image/png" && !is_png) ||
                (file.mimetype==="image/jpeg" && !is_jpeg)){
                return res.status(400).json({message:"Uploaded file content does not match its image type"});
            }
        }
        next();
    }catch(error){
        next(error);
    }
};

router.use(auth_middleware);
router.get("/activity",task_controller.get_activity);
router.get("/",task_controller.get_tasks);
router.post("/",task_controller.create_task);
router.get("/:taskId/attachments/:attachmentId",task_controller.get_attachment);
router.post("/:taskId/attachments",parse_uploads,verify_image_contents,task_controller.add_attachments);
router.delete("/:taskId/attachments/:attachmentId",task_controller.delete_attachment);
router.post("/:taskId/summary",task_controller.summarize_task);
router.post("/:taskId/ask",task_controller.ask_documents);
router.get("/:taskId",task_controller.get_task);
router.put("/:taskId",task_controller.update_task);
router.delete("/:taskId",task_controller.delete_task);

module.exports=router;
