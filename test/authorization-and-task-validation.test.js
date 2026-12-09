const test=require("node:test");
const assert=require("node:assert/strict");
const Task=require("../models/task.model");
const Activity=require("../models/activity.model");
const {create_task}=require("../controller/task.controller");
const role_middleware=require("../middleware/role.middleware");

const make_response=()=>({
    status_code:200,
    status(code){
        this.status_code=code;
        return this;
    },
    json(body){
        this.body=body;
        return this;
    }
});

test("task title validation enforces the 3 to 120 character range",async()=>{
    for(const title of ["ab","x".repeat(121)]){
        const response=make_response();
        await create_task(
            {body:{title},user:{user_id:"507f1f77bcf86cd799439011"}},
            response
        );
        assert.equal(response.status_code,400);
        assert.match(response.body.message,/3 to 120/);
    }
});

test("task creation accepts titles at both validation boundaries",async(t)=>{
    const original_task_create=Task.create;
    const original_activity_create=Activity.create;
    t.after(()=>{
        Task.create=original_task_create;
        Activity.create=original_activity_create;
    });

    Task.create=async(task)=>({
        ...task,
        _id:"507f1f77bcf86cd799439012",
        attachments:[]
    });
    Activity.create=async()=>({});

    for(const title of ["abc","x".repeat(120)]){
        const response=make_response();
        await create_task(
            {body:{title},user:{user_id:"507f1f77bcf86cd799439011"}},
            response
        );
        assert.equal(response.status_code,201);
        assert.equal(response.body.task.title,title);
    }
});

test("admin role middleware rejects users and allows admins",()=>{
    const require_admin=role_middleware(["admin"]);
    let next_called=false;
    const denied=make_response();
    require_admin({user:{role:"user"}},denied,()=>{next_called=true;});
    assert.equal(denied.status_code,403);
    assert.equal(next_called,false);

    const allowed=make_response();
    require_admin({user:{role:"admin"}},allowed,()=>{next_called=true;});
    assert.equal(next_called,true);
});
