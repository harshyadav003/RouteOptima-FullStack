const request = require("supertest");
const { randomBytes } = require("node:crypto");
const User = require("../server/models/User");
const { createToken } = require("../server/middleware/auth");

process.env.JWT_SECRET = randomBytes(64).toString("hex");

const user = {
    _id:"507f1f77bcf86cd799439011",
    name:"Test User",
    role:"personal",
    active:true
};

const token = createToken(user);

User.findById = async id => {
    return String(id) === user._id ? user : null;
};

function authenticatedRequest(app){

    const client = request(app);
    const result = {};

    for(const method of ["get","post","patch","delete","put"]){

        result[method] = path =>
            client[method](path)
                .set("Authorization",`Bearer ${token}`);
    }

    return result;
}

module.exports = authenticatedRequest;
