import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class AntiCheatEvents extends BaseModel {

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
                username: {
                    type: DataTypes.STRING(12),
                    allowNull: true
                },
                world: {
                    type: DataTypes.STRING(32),
                    allowNull: true
                },
                action: {
                    type: DataTypes.STRING(64),
                    allowNull: false
                },
                ruleKey: {
                    type: DataTypes.STRING(64),
                    allowNull: false
                },
                severity: {
                    type: DataTypes.STRING(16),
                    allowNull: false,
                    defaultValue: 'low'
                },
                strikePoints: {
                    type: DataTypes.INTEGER(11),
                    allowNull: false,
                    defaultValue: 0
                },
                ipAddress: {
                    type: DataTypes.STRING(64),
                    allowNull: true
                },
                socketId: {
                    type: DataTypes.STRING(128),
                    allowNull: true
                },
                roomId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                metadata: {
                    type: DataTypes.JSON,
                    allowNull: true
                },
                detectedAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: sequelize.literal('CURRENT_TIMESTAMP')
                }
            },
            { sequelize, timestamps: false, tableName: 'anti_cheat_events' }
        )
    }

    static associate(db) {
        this.belongsTo(db.users, {
            foreignKey: 'userId'
        })
        this.belongsTo(db.antiCheatRules, {
            foreignKey: 'ruleKey'
        })
        this.hasOne(db.antiCheatStrikes, {
            foreignKey: 'eventId',
            as: 'strike'
        })
    }

}
