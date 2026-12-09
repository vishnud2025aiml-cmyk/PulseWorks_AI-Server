const test=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const User=require("../models/user.model");
const {
    login_user,
    logout_user
}=require("../controller/auth.controller");

test("production auth cookies support cross-origin frontend requests",async(t)=>{
    const original_find_one=User.findOne;
    const original_compare=bcrypt.compare;
    const original_node_env=process.env.NODE_ENV;
    const original_jwt_secret=process.env.JWT_SECRET;
    t.after(()=>{
        User.findOne=original_find_one;
        bcrypt.compare=original_compare;
        if(original_node_env===undefined){
            delete process.env.NODE_ENV;
        }else{
            process.env.NODE_ENV=original_node_env;
        }
        if(original_jwt_secret===undefined){
            delete process.env.JWT_SECRET;
        }else{
            process.env.JWT_SECRET=original_jwt_secret;
        }
    });

    process.env.NODE_ENV="production";
    process.env.JWT_SECRET="test-secret";
    User.findOne=async()=>({
        _id:"507f1f77bcf86cd799439011",
        name:"Test User",
        email:"test@example.com",
        password:"hashed-password",
        role:"user"
    });
    bcrypt.compare=async()=>true;

    const response={
        status_code:200,
        status(code){
            this.status_code=code;
            return this;
        },
        json(body){
            this.body=body;
            return this;
        },
        cookie(name,value,options){
            this.cookie_data={name,value,options};
            return this;
        },
        clearCookie(name,options){
            this.clear_cookie_data={name,options};
            return this;
        }
    };

    await login_user(
        {body:{email:"test@example.com",password:"password"}},
        response
    );
    assert.equal(response.status_code,200);
    assert.equal(response.cookie_data.name,"token");
    assert.equal(response.cookie_data.options.sameSite,"none");
    assert.equal(response.cookie_data.options.secure,true);
    assert.equal(response.cookie_data.options.httpOnly,true);

    logout_user({},response);
    assert.equal(response.clear_cookie_data.name,"token");
    assert.equal(response.clear_cookie_data.options.sameSite,"none");
    assert.equal(response.clear_cookie_data.options.secure,true);
    assert.equal(response.clear_cookie_data.options.httpOnly,true);
});
