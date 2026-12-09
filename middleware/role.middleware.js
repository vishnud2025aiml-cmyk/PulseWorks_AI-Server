const role_middleware=(allowed_roles)=>{
    return (req,res,next)=>{
        if(!allowed_roles.includes(req.user.role)){
            return res.status(403).json({
                message:"Access denied. You don't have permission"
            });
        }
        next();
    };
};

module.exports=role_middleware;