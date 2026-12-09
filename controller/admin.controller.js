const User=require("../models/user.model");

const list_users=async(req,res)=>{
    const parsed_page=Number.parseInt(req.query.page,10);
    const parsed_limit=Number.parseInt(req.query.limit,10);
    const page=Number.isInteger(parsed_page) && parsed_page>0 ? parsed_page : 1;
    const limit=Number.isInteger(parsed_limit) && parsed_limit>0
        ? Math.min(parsed_limit,50)
        : 10;

    try{
        const [users,total]=await Promise.all([
            User.find({})
                .select("name email role createdAt")
                .sort({createdAt:-1})
                .skip((page-1)*limit)
                .limit(limit)
                .lean(),
            User.countDocuments()
        ]);
        res.status(200).json({
            users,
            pagination:{
                page,
                limit,
                total,
                totalPages:Math.ceil(total/limit)
            }
        });
    }catch(error){
        console.error("Failed to load users:",error.message);
        res.status(500).json({message:"Unable to load users"});
    }
};

module.exports={list_users};
