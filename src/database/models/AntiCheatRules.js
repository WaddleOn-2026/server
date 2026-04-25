import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class AntiCheatRules extends BaseModel {

    static init(sequelize, DataTypes) {
        return super.init(
            {
                key: {
                    type: DataTypes.STRING(64),
                    allowNull: false,
                    primaryKey: true
                },
                enabled: {
                    type: DataTypes.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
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
                detectOnly: {
                    type: DataTypes.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
                },
                description: {
                    type: DataTypes.STRING(255),
                    allowNull: true
                },
                config: {
                    type: DataTypes.JSON,
                    allowNull: true
                },
                createdAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: sequelize.literal('CURRENT_TIMESTAMP')
                },
                updatedAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: sequelize.literal('CURRENT_TIMESTAMP')
                }
            },
            { sequelize, timestamps: false, tableName: 'anti_cheat_rules' }
        )
    }

}
