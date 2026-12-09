const test=require("node:test");
const assert=require("node:assert/strict");
const {Writable}=require("node:stream");
const cloudinary=require("cloudinary").v2;
const storage=require("../config/cloudinary");

const configure_test_credentials=(t)=>{
    const names=[
        "CLOUDINARY_CLOUD_NAME",
        "CLOUDINARY_API_KEY",
        "CLOUDINARY_API_SECRET"
    ];
    const previous=names.map((name)=>process.env[name]);
    process.env.CLOUDINARY_CLOUD_NAME="test-cloud";
    process.env.CLOUDINARY_API_KEY="test-key";
    process.env.CLOUDINARY_API_SECRET="test-secret";
    t.after(()=>{
        names.forEach((name,index)=>{
            if(previous[index]===undefined) delete process.env[name];
            else process.env[name]=previous[index];
        });
    });
};

test("Cloudinary upload reports missing backend environment settings",async(t)=>{
    const names=[
        "CLOUDINARY_CLOUD_NAME",
        "CLOUDINARY_API_KEY",
        "CLOUDINARY_API_SECRET"
    ];
    const previous=names.map((name)=>process.env[name]);
    names.forEach((name)=>delete process.env[name]);
    t.after(()=>{
        names.forEach((name,index)=>{
            if(previous[index]===undefined) delete process.env[name];
            else process.env[name]=previous[index];
        });
    });

    await assert.rejects(
        storage.upload_images([{buffer:Buffer.from("not uploaded")}]),
        (error)=>error.code==="CLOUDINARY_CONFIGURATION" &&
            error.message.includes("CLOUDINARY_CLOUD_NAME")
    );
});

test("Cloudinary upload streams image buffers as authenticated assets",async(t)=>{
    configure_test_credentials(t);
    const original_upload_stream=cloudinary.uploader.upload_stream;
    const received=[];
    t.after(()=>{
        cloudinary.uploader.upload_stream=original_upload_stream;
    });

    cloudinary.uploader.upload_stream=(options,callback)=>{
        const stream=new Writable({
            write(chunk,encoding,done){
                received.push(Buffer.from(chunk));
                done();
            },
            final(done){
                callback(null,{public_id:`${options.folder}/${options.public_id}`});
                done();
            }
        });
        assert.equal(options.type,"authenticated");
        assert.equal(options.resource_type,"image");
        return stream;
    };

    const image=Buffer.from([137,80,78,71,13,10,26,10]);
    const [uploaded]=await storage.upload_images([{buffer:image}]);
    assert.deepEqual(Buffer.concat(received),image);
    assert.match(uploaded.public_id,/^pulseworks\/tasks\//);
});
