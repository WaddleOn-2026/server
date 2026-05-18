import BaseModel from '../BaseModel'

import Sequelize from 'sequelize'


export default class NameApprovalRequests extends BaseModel {

    static init(sequelize, DataTypes) {
        return super.init(
            {
                id: {
                    type: DataTypes.INTEGER(11),
                    allowNull: false,
                    primaryKey: true,
                    autoIncrement: true
                },
                userId: {
                    type: DataTypes.INTEGER(11),
                    allowNull: false
                },
                requestedUsername: {
                    type: DataTypes.STRING(12),
                    allowNull: false
                },
                status: {
                    type: DataTypes.STRING(16),
                    allowNull: false,
                    defaultValue: 'pending'
                },
                reviewedBy: {
                    type: DataTypes.INTEGER(11),
                    allowNull: true
                },
                reviewedAt: {
                    type: Sequelize.DATE,
                    allowNull: true
                },
                reviewNote: {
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
            { sequelize, timestamps: false, tableName: 'name_approval_requests' }
        )
    }

    static associate(db) {
        this.belongsTo(db.users, {
            foreignKey: 'userId',
            as: 'user'
        })
    }

}
