const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    authMethod:{type:String,enum:['password','email_link'],default:'password'},
    authSource:{type:String,enum:['local','cloudflare'],default:'local'},
    invitationPending:{type:Boolean,default:false},
    credentialVersion: {type: Number, default: 0},
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
      required: function(){return this.authSource!=='cloudflare'&&!this.invitationPending&&this.authMethod!=='email_link';},
      minlength: 12,
      select: false
    },
    role: {
      type: String,
      enum: [
        'super_admin',
        'head_brand',
        'bank_design',
        'pay_design',
        'comms_design',
        'procurement_officer',
        'admin',
        'viewer',
        'user'
      ],
      default: 'viewer'
    },
    avatar: {
      type: String,
      default: ''
    },
    designApprovalRole:{type:String,enum:[null,'None','Creative Head','Art Director'],default:null},
    canAssignDesignWork: {type:Boolean,default:false},
    productionApprover: {
      type: Boolean,
      default: false
    },
    assignedMenus: { type: [String], default: null },
    menuAccess: { type: [{ _id: false, menu: {type:String, enum:['properties','posm','reports']}, units: [{type:String, enum:['Bank','Pay','Comms','Creative','Merchandising']}] }], default: [] },
    department: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    jobLevel: {
      type: String,
      enum: ['', 'head', 'deputy_head', 'manager', 'staff'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password helper
userSchema.methods.comparePassword = async function (candidatePassword) {
  return this.password ? bcrypt.compare(candidatePassword, this.password) : false;
};

module.exports = mongoose.model('User', userSchema);
