import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class AntiCheatStrikes extends BaseModel {

    static init(sequelize, DataTypes) {
        return super.init(
            {
                id: {
                    type: DataTypes.BIGINT.UNSIGNED,
                    allowNull: false,
                    primaryKey: true,
                    autoIncrement: true
                },
                userId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                eventId: {
                    type: DataTypes.BIGINT.UNSIGNED,
                    allowNull: false
                },
                ruleKey: {
                    type: DataTypes.STRING(64),
                    allowNull: false
                },
                points: {
                    type: DataTypes.INTEGER(11),
                    allowNull: false,
                    defaultValue: 1
                },
                reason: {
                    type: DataTypes.STRING(255),
                    allowNull: false
                },
                active: {
                    type: DataTypes.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
                },
                expiresAt: {
                    type: Sequelize.DATE,
                    allowNull: true
                },
                createdAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: sequelize.literal('CURRENT_TIMESTAMP')
                }
            },
            { sequelize, timestamps: false, tableName: 'anti_cheat_strikes' }
        )
    }

    static associate(db) {
        this.belongsTo(db.users, {
            foreignKey: 'userId'
        })
        this.belongsTo(db.antiCheatEvents, {
            foreignKey: 'eventId'
        })
        this.belongsTo(db.antiCheatRules, {
            foreignKey: 'ruleKey'
        })
    }

}
