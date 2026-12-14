const {
    randomBytes,
    scrypt,
    timingSafeEqual
} = require("node:crypto");

const { promisify } = require("node:util");

const derive = promisify(scrypt);

const options = {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024
};

async function hashPassword(password) {

    const salt = randomBytes(16).toString("hex");

    const hash = await derive(
        password, salt, 64, options
    );

    return `${salt}:${hash.toString("hex")}`;
}

async function verifyPassword(password, stored) {

    if (typeof stored !== "string") return false;

    const [salt, hash] = stored.split(":");

    if (!salt || !hash || hash.length !== 128) {
        return false;
    }

    const expected = Buffer.from(hash, "hex");

    const actual = await derive(
        password, salt, 64, options
    );

    return expected.length === actual.length &&
        timingSafeEqual(expected, actual);
}

module.exports = {
    hashPassword,
    verifyPassword
};
