import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class ModerationReports extends BaseModel {

    static init(sequelize, DataTypes) {
        return super.init(
            {
                id: {
                    type: DataTypes.BIGINT.UNSIGNED,
                    allowNull: false,
                    primaryKey: true,
                    autoIncrement: true
                },
                reporterUserId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                reportedUserId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                category: {
                    type: DataTypes.STRING(32),
                    allowNull: false
                },
                status: {
                    type: DataTypes.STRING(16),
                    allowNull: false,
                    defaultValue: 'pending'
                },
                priority: {
                    type: DataTypes.STRING(16),
                    allowNull: false,
                    defaultValue: 'normal'
                },
                message: {
                    type: DataTypes.STRING(500),
                    allowNull: true
                },
                evidence: {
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
                reviewedBy: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                reviewedAt: {
                    type: Sequelize.DATE,
                    allowNull: true
                },
                actionNote: {
                    type: DataTypes.STRING(255),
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
            { sequelize, timestamps: false, tableName: 'moderation_reports' }
        )
    }

    static associate(db) {
        this.belongsTo(db.users, {
            foreignKey: 'reporterUserId',
            as: 'reporterUser'
        })
        this.belongsTo(db.users, {
            foreignKey: 'reportedUserId',
            as: 'reportedUser'
        })
        this.belongsTo(db.users, {
            foreignKey: 'reviewedBy',
            as: 'reviewer'
        })
    }

}
