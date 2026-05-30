import Plugin from '@plugin/Plugin'

import { createLoginValidationSchema, genSuccessResult } from '@utils/login'
import { formatBanMessage } from '@utils/ban'
import { hasProps, isLength, isString } from '@utils/validation'

import bcrypt from 'bcrypt'
import Validator from 'fastest-validator'


export default class Login extends Plugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'login': this.login,
            'token_login': this.tokenLogin
        }

        this.check = this.createValidator()

        this.responses = {
            notFound: {
                success: false,
                message: 'Penguin not found. Try Again?'
            },
            wrongPassword: {
                success: false,
                message: 'Incorrect password. NOTE: Passwords are CaSe SeNsiTIVE'
            },
            emailNotVerified: {
                success: false,
                message: 'Please verify your email address before logging in.'
            }
        }
    }

    // Events

    async login(args, user) {
        if (user.loginSent) {
            return user.close()
        }

        // Only handle login once
        user.loginSent = true

        let check = this.check({ username: args.username, password: args.password })

        if (check != true) {
            // Invalid data input
            user.send('login', {
                success: false,
                message: check[0].message
            })

        } else {
            // Comparing password and checking for user existence
            user.send('login', await this.comparePasswords(args, user))
        }

        user.close()
    }

    async tokenLogin(args, user) {
        if (user.loginSent) {
            return user.close()
        }

        // Only handle login once
        user.loginSent = true

        user.send('login', await this.compareTokens(args, user))
        user.close()
    }

    // Functions

    createValidator() {
        let validator = new Validator()
        return validator.compile(createLoginValidationSchema())
    }

    async comparePasswords(args, user) {
        let load = await user.load(args.username)
        if (!load) {
            return this.responses.notFound
        }

        let match = await bcrypt.compare(args.password, user.password)
        if (!match) {
            return this.responses.wrongPassword
        }

        let banned = this.checkBanned(user)
        if (banned) {
            return banned
        }

        let accountState = this.checkAccountState(user)
        if (accountState) {
            return accountState
        }

        return await genSuccessResult(user, this.db, this.config)
    }

    async compareTokens(args, user) {
        if (!hasProps(args, 'username', 'token')) {
            return this.responses.wrongPassword
        }

        if (!isLength(args.username, 4, 12) || !isString(args.token)) {
            return this.responses.wrongPassword
        }

        let split = args.token.split(':')
        if (split.length != 2) {
            return this.responses.wrongPassword
        }

        let load = await user.load(args.username, split[0])
        if (!load) {
            return this.responses.notFound
        }

        if (!user.authToken) {
            return this.responses.wrongPassword
        }

        let match = await bcrypt.compare(split[1], user.authToken.validator)
        if (!match) {
            return this.responses.wrongPassword
        }

        let banned = this.checkBanned(user)
        if (banned) {
            return banned
        }

        let accountState = this.checkAccountState(user)
        if (accountState) {
            return accountState
        }

        return await genSuccessResult(user, this.db, this.config)
    }

    checkBanned(user) {
        if (user.permaBan) {
            return {
                success: false,
                message: formatBanMessage({ permanent: true, message: user.ban?.message })
            }
        }

        if (!user.ban) {
            return
        }

        let hours = Math.max(1, Math.ceil((user.ban.expires - Date.now()) / 60 / 60 / 1000))
        return {
            success: false,
            message: formatBanMessage({ hours, message: user.ban.message })
        }
    }

    checkAccountState(user) {
        if (this.config.account?.requireEmailVerification === false) {
            return
        }

        if (!user.emailVerified) {
            return this.responses.emailNotVerified
        }
    }
}
