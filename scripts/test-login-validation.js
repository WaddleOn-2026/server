const assert = require('assert')

require('@babel/register')({
    extensions: ['.js']
})

const Login = require('../src/plugin/plugins/login/Login').default
const Register = require('../src/plugin/plugins/login/Register').default

const handler = {
    users: null,
    db: null,
    config: {},
    plugins: { plugins: {} }
}

const login = new Login(handler)
const register = new Register(handler)

const loginResult = login.check({
    username: 'pentestbot',
    password: 'pentestpass'
})

assert.strictEqual(
    loginResult,
    true,
    'login must not enforce new-account password complexity rules'
)

const registerResult = register.check({
    email: 'pentestbot@example.com',
    username: 'pentestbot',
    password: 'pentestpass'
})

assert.notStrictEqual(
    registerResult,
    true,
    'registration must keep enforcing password complexity rules'
)

assert.match(
    registerResult[0].message,
    /uppercase letter, numbers, and one symbol/i
)

console.log('login validation regression passed')
