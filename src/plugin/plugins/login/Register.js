import Plugin from '@plugin/Plugin'

import { genSuccessResult } from '@utils/login'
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
                    emailMin: 'Your Email Address is too short. Please try again',
                    emailMax: 'Your Email Address is too long. Please try again'
                }
            },
            username: {
                empty: false,
                trim: true,
                type: 'string',
                pattern: /[A-Za-z0-9 ]/,
                min: 4,
                max: 12,
                messages: {
                    stringEmpty: 'You must provide your Penguin Name to enter Club Penguin',
                    stringMin: 'Your Penguin Name is too short. Please try again',
                    stringMax: 'Your Penguin Name is too long. Please try again',
                    stringPattern: 'This username is not accepted'
                }
            },
            password: {
                empty: false,
                trim: true,
                type: 'string',
                pattern: /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=\[\]{};\':"\\\\|,.<>\/?`~ ]).+$/,
                min: 8,
                max: 60,
                messages: {
                    stringEmpty: 'You must provide your password to enter Club Penguin',
                    stringMin: 'Your password is too short. Please try again',
                    stringMax: 'Your password is too long. Please try again',
                    stringPattern: 'Your password must contain one uppercase letter, numbers, and one symbol'
                }
            }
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
        try {
            let color = isNumber(args.color) && args.color <= 15 ? args.color : 1
            let password = await bcrypt.hash(args.password, this.config.crypto.rounds)

            console.log(args.email)
            let newUser = await this.db.users.create({
                username: args.username,
                email: args.email,
                password: password,
                color: color
            })

            Object.assign(user, newUser.get({ plain: true }))
            user.setPermissions()

            return await genSuccessResult(user, this.db, this.config)
        } catch {
            return this.responses.genericError
        }
    }

}