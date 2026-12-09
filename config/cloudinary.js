const crypto=require("node:crypto");
const {Readable}=require("node:stream");
const cloudinary=require("cloudinary").v2;

const get_cloudinary=()=>{
    const cloud_name=process.env.CLOUDINARY_CLOUD_NAME;
    const api_key=process.env.CLOUDINARY_API_KEY;
    const api_secret=process.env.CLOUDINARY_API_SECRET;
    if(!cloud_name || !api_key || !api_secret){
        const error=new Error(
            "Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env"
        );
        error.code="CLOUDINARY_CONFIGURATION";
        throw error;
    }
    cloudinary.config({
        cloud_name,
        api_key,
        api_secret,
        secure:true
    });
    return cloudinary;
};

const upload_image=(buffer)=>{
    const client=get_cloudinary();
    return new Promise((resolve,reject)=>{
        const upload_stream=client.uploader.upload_stream({
            folder:"pulseworks/tasks",
            public_id:crypto.randomBytes(16).toString("hex"),
            resource_type:"image",
            type:"authenticated",
            allowed_formats:["png","jpg","jpeg"]
        },(error,result)=>{
            if(error) return reject(error);
            resolve(result);
        });
        Readable.from([buffer]).pipe(upload_stream);
    });
};

const delete_image=async(public_id)=>{
    const result=await get_cloudinary().uploader.destroy(public_id,{
        resource_type:"image",
        type:"authenticated",
        invalidate:true
    });
    if(result.result!=="ok" && result.result!=="not found"){
        throw new Error(`Cloudinary did not delete image ${public_id}`);
    }
};

const upload_images=async(files)=>{
    const results=await Promise.allSettled(files.map((file)=>upload_image(file.buffer)));
    const uploaded=results
        .filter((result)=>result.status==="fulfilled")
        .map((result)=>result.value);
    const failure=results.find((result)=>result.status==="rejected");
    if(failure){
        const cleanup=await Promise.allSettled(uploaded.map((image)=>delete_image(image.public_id)));
        const cleanup_failures=cleanup.filter((result)=>result.status==="rejected");
        if(cleanup_failures.length){
            throw new AggregateError(
                [failure.reason,...cleanup_failures.map((result)=>result.reason)],
                "Cloudinary upload failed and some uploaded images could not be removed"
            );
        }
        throw failure.reason;
    }
    return uploaded;
};

const delete_images=async(public_ids)=>{
    const results=await Promise.allSettled(public_ids.map(delete_image));
    const failures=results
        .filter((result)=>result.status==="rejected")
        .map((result)=>result.reason);
    if(failures.length){
        throw new AggregateError(failures,"Unable to delete all Cloudinary images");
    }
};

const get_signed_image_url=(public_id)=>get_cloudinary().url(public_id,{
    resource_type:"image",
    type:"authenticated",
    sign_url:true,
    secure:true
});

module.exports={
    upload_images,
    delete_images,
    get_signed_image_url
};
