import Plugin from '@plugin/Plugin'

import { createValidationSchema, genSuccessResult } from '@utils/login'
import { isNumber } from '@utils/validation'
import { Op } from 'sequelize'

import bcrypt from 'bcrypt'
import Validator from 'fastest-validator'


export default class Register extends Plugin {

    constructor(handler) {
        super(handler)

        this.events = { 'register': this.register }

        this.responses = {
            captcha: {
                success: false,
                message: 'Captcha failed'
            },
            genericError: {
                success: false,
                message: 'There was an error'
            },
            userExists: {
                success: false,
                message: 'Sorry! That username or email is already in use'
            }
        }

        this.check = this.createValidator()
    }

    // Events

    async register(args, user) {
        let check = this.check({
            email: args.email,
            username: args.username,
            password: args.password
        })

        if (check != true) {
            user.send('register', {
                success: false,
                message: check[0].message
            })
        } else {
            user.send('register', await this.tryRegister(args, user))
        }

        user.close()
    }

    // Functions

    createValidator() {
        let validator = new Validator()

        let schema = {
            email: {
                empty: false,
                normalize: true,
                type: 'email',
                min: 3,
                max: 254,
                messages: {
                    email: 'You are unable to register an account using this email address',
                    emailEmpty: 'You must provide an Email Address to enter Club Penguin',
                    emailMin: 'Your Email Address must be at least {expected} characters',
                    emailMax: 'Your Email Address must be at most {expected} characters'
                }
            },
            ...createValidationSchema()
        }

        return validator.compile(schema)
    }

    async tryRegister(args, user) {
        let captcha = await this.checkCaptcha(args.captchaToken)
        if (!captcha) {
            return this.responses.captcha
        }

        let maybeUser = await this.db.users.findOne({
            where: {
                [Op.or]: [
                    { username: args.username },
                    { email: args.email }
                ]
            }
        })

        if (maybeUser) {
            return this.responses.userExists
        }

        return await this.onRegisterSuccess(args, user)
    }

    async checkCaptcha(token) {
        if (!this.config.captchaSecret) {
            return true
        }

        let payload = new URLSearchParams({
            secret: this.config.captchaSecret,
            response: token
        })

        let res = await fetch('https://hcaptcha.com/siteverify', {
            method: "POST",
            body: payload.toString()
        })

        if (!res.ok) {
            return false
        }

        let data = await res.json()
        return data.success
    }

    async onRegisterSuccess(args, user) {
        let color = isNumber(args.color) && args.color <= 15 ? args.color : 1
        let password = await bcrypt.hash(args.password, this.config.crypto.rounds)

        let emplaced = await user.emplace({
            username: args.username,
            email: args.email,
            password: password,
            color: color,
            emailVerified: this.config.account?.requireEmailVerification === false,
            emailVerifiedAt: this.config.account?.requireEmailVerification === false ? new Date() : null
        })

        if (emplaced) {
            return await genSuccessResult(user, this.db, this.config)
        } else {
            return this.responses.genericError
        }
    }

}
