import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class PlayerLogs extends BaseModel {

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
                    type: DataTypes.STRING(20),
                    allowNull: true
                },
                displayName: {
                    type: DataTypes.STRING(20),
                    allowNull: true
                },
                action: {
                    type: DataTypes.STRING(64),
                    allowNull: false
                },
                details: {
                    type: DataTypes.JSON,
                    allowNull: true
                },
                roomId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                world: {
                    type: DataTypes.STRING(32),
                    allowNull: true
                },
                ipAddress: {
                    type: DataTypes.STRING(64),
                    allowNull: true
                },
                createdAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: sequelize.literal('CURRENT_TIMESTAMP')
                }
            },
            { sequelize, timestamps: false, tableName: 'player_logs' }
        )
    }

    static associate(db) {
        this.belongsTo(db.users, {
            foreignKey: 'userId',
            as: 'user'
        })
    }

}
