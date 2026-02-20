'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Plus,
  Edit,
  Trash2,
  Users,
  Calendar,
  Shield,
  Mail,
  User as UserIcon,
  Phone,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { UserRole } from '@prisma/client'
import { formatInUserTimezone } from '@/lib/timezone'
import { useUsers, useCreateUser, useUpdateUser, useTenants } from '@/hooks/use-admin'
import { User } from '@/lib/auth-context'
import { useTranslations } from 'next-intl'

interface UserFormData {
  email: string
  firstName: string
  lastName: string
  role: UserRole
  password: string
  tenantId?: string
  phoneNumber?: string
}

export default function UsersPage() {
  const t = useTranslations()
  const { user } = useAuth()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    onConfirm: () => void
  } | null>(null)
  const [formData, setFormData] = useState<UserFormData>({
    email: '',
    firstName: '',
    lastName: '',
    role: UserRole.USER,
    password: '',
    tenantId: user?.tenantId || '',
    phoneNumber: '',
  })

  // Use React Query hooks
  const { data: usersData, isLoading } = useUsers()
  const users = usersData?.users || []

  const { data: tenantsData, isLoading: tenantsLoading } = useTenants(
    user?.role === UserRole.SYSTEM_ADMIN ? {} : undefined
  )
  const tenants = tenantsData?.tenants || []

  const createUserMutation = useCreateUser()
  const updateUserMutation = useUpdateUser(editingUserId || '')

  const resetForm = () => {
    setFormData({
      email: '',
      firstName: '',
      lastName: '',
      role: UserRole.USER,
      password: '',
      tenantId: user?.tenantId || '',
      phoneNumber: '',
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      if (editingUser) {
        const updateData = {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          role: formData.role,
          tenantId: formData.tenantId,
          phoneNumber: formData.phoneNumber || null,
          ...(formData.password ? { password: formData.password } : {}),
        }
        await updateUserMutation.mutateAsync(updateData)
        setEditingUser(null)
        setEditingUserId(null)
        resetForm()
        setIsCreateDialogOpen(false)
        toast.success(t('users.toast.userUpdatedSuccess'))
      } else {
        const createData = {
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName,
          lastName: formData.lastName,
          role: formData.role,
          tenantId: formData.tenantId,
          phoneNumber: formData.phoneNumber || null,
        }
        await createUserMutation.mutateAsync(createData)
        resetForm()
        setIsCreateDialogOpen(false)
        toast.success(t('users.toast.userCreatedSuccess'))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('users.toast.error'))
    }
  }

  const handleEdit = (userData: User) => {
    setEditingUser(userData)
    setEditingUserId(userData.id)
    setFormData({
      email: userData.email,
      firstName: userData.firstName || '',
      lastName: userData.lastName || '',
      role: userData.role as UserRole,
      password: '',
      tenantId: userData.tenantId,
      phoneNumber: userData.phoneNumber || '',
    })
  }

  const handleDeleteConfirm = async (userId: string) => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error(t('users.toast.deleteUserError'))
      }

      toast.success(t('users.toast.userDeletedSuccess'))
      // Refetch users data
      window.location.reload()
    } catch {
      toast.error(t('users.toast.deleteUserError'))
    }
    setConfirmDialog(null)
  }

  const handleDelete = (userId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: t('users.deleteUser'),
      message: t('users.deleteConfirmationMessage'),
      onConfirm: () => handleDeleteConfirm(userId),
    })
  }

  const availableRoles =
    user?.role === UserRole.SYSTEM_ADMIN
      ? [UserRole.SYSTEM_ADMIN, UserRole.ADMIN, UserRole.USER]
      : [UserRole.ADMIN, UserRole.USER]

  // Redirect non-admin users
  if (user?.role !== UserRole.ADMIN && user?.role !== UserRole.SYSTEM_ADMIN) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">{t('users.accessDenied')}</h3>
          <p className="mt-1 text-sm text-gray-500">{t('users.accessDeniedMessage')}</p>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('users.loadingUsers')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('users.title')}</h1>
          <p className="text-gray-600">
            {user?.role === UserRole.SYSTEM_ADMIN
              ? t('users.manageAcrossAllTenants')
              : t('users.manageWithinOrganization')}
          </p>
        </div>
        <Dialog
          open={isCreateDialogOpen || !!editingUser}
          onOpenChange={(open) => {
            if (!open) {
              setIsCreateDialogOpen(false)
              setEditingUser(null)
              resetForm()
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                resetForm()
                setEditingUser(null)
                setIsCreateDialogOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('users.addUser')}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>
                {editingUser ? t('users.editUser') : t('users.createNewUser')}
              </DialogTitle>
              <DialogDescription>
                {editingUser ? t('users.updateUserDescription') : t('users.addUserDescription')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">{t('users.fields.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t('users.fields.emailPlaceholder')}
                  required
                />
              </div>
              <div>
                <Label htmlFor="firstName">{t('users.fields.firstName')}</Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  placeholder={t('users.fields.firstNamePlaceholder')}
                  required
                />
              </div>
              <div>
                <Label htmlFor="lastName">{t('users.fields.lastName')}</Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  placeholder={t('users.fields.lastNamePlaceholder')}
                />
              </div>
              <div>
                <Label htmlFor="role">{t('users.fields.role')}</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value as UserRole })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('users.selectRole')} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role === UserRole.SYSTEM_ADMIN
                          ? t('users.roles.systemAdmin')
                          : role === UserRole.ADMIN
                            ? t('users.roles.admin')
                            : t('users.roles.user')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {user?.role === UserRole.SYSTEM_ADMIN && (
                <div>
                  <Label htmlFor="tenantId">{t('users.fields.tenant')}</Label>
                  <Select
                    value={formData.tenantId}
                    onValueChange={(value) => setFormData({ ...formData, tenantId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('users.selectTenant')} />
                    </SelectTrigger>
                    <SelectContent>
                      {tenantsLoading ? (
                        <div className="px-2 py-1 text-sm text-gray-500">
                          {t('users.loadingTenants')}
                        </div>
                      ) : !tenants || tenants.length === 0 ? (
                        <div className="px-2 py-1 text-sm text-gray-500">
                          {t('users.noTenantsAvailable')}
                        </div>
                      ) : tenants && tenants.length > 0 ? (
                        tenants.map((tenant) => (
                          <SelectItem key={tenant.id} value={tenant.id}>
                            {tenant.name}
                          </SelectItem>
                        ))
                      ) : (
                        <div className="px-2 py-1 text-sm text-gray-500">
                          {t('users.noTenantsAvailable')}
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="password">{t('users.fields.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={t('users.fields.passwordPlaceholder')}
                  required={!editingUser}
                />
                {editingUser && (
                  <p className="mt-1 text-sm text-gray-500">
                    {t('users.leaveBlankForExistingPassword')}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="phoneNumber">{t('users.fields.phoneNumber')}</Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  placeholder={t('users.fields.phoneNumberPlaceholder')}
                />
                <p className="mt-1 text-sm text-gray-500">{t('users.phoneNumberAutoVerified')}</p>
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreateDialogOpen(false)
                    setEditingUser(null)
                    resetForm()
                  }}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={createUserMutation.isPending || updateUserMutation.isPending}
                >
                  {createUserMutation.isPending || updateUserMutation.isPending
                    ? t('users.saving')
                    : editingUser
                      ? t('users.updateUser')
                      : t('users.createUser')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('users.title')}</CardTitle>
          <CardDescription>
            {user?.role === UserRole.SYSTEM_ADMIN
              ? t('users.allUsersAcrossTenants')
              : t('users.usersWithinOrganization')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('users.table.user')}</TableHead>
                <TableHead>{t('users.table.role')}</TableHead>
                {user?.role === UserRole.SYSTEM_ADMIN && (
                  <TableHead>{t('users.table.tenant')}</TableHead>
                )}
                <TableHead>{t('users.table.status')}</TableHead>
                <TableHead>{t('users.table.created')}</TableHead>
                <TableHead>{t('users.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((userData) => (
                <TableRow key={userData.id}>
                  <TableCell>
                    <div className="flex items-center space-x-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                        <UserIcon className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <div className="font-medium">{userData.firstName || userData.email}</div>
                        <div className="flex flex-col space-y-1">
                          <div className="flex items-center space-x-1 text-sm text-gray-500">
                            <Mail className="h-3 w-3" />
                            <span>{userData.email}</span>
                          </div>
                          {userData.phoneNumber && (
                            <div className="flex items-center space-x-1 text-sm text-gray-500">
                              <Phone className="h-3 w-3" />
                              <span>{userData.phoneNumber}</span>
                              {userData.phoneVerified && (
                                <span className="text-xs text-green-600">✓</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Shield className="h-4 w-4 text-gray-500" />
                      <Badge
                        variant={
                          userData.role === UserRole.SYSTEM_ADMIN
                            ? 'default'
                            : userData.role === UserRole.ADMIN
                              ? 'secondary'
                              : 'outline'
                        }
                      >
                        {userData.role === UserRole.SYSTEM_ADMIN
                          ? t('users.roles.systemAdmin')
                          : userData.role === UserRole.ADMIN
                            ? t('users.roles.admin')
                            : t('users.roles.user')}
                      </Badge>
                    </div>
                  </TableCell>
                  {user?.role === UserRole.SYSTEM_ADMIN && (
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <span className="text-sm">
                          {userData.tenant?.name || t('users.noTenant')}
                        </span>
                        {userData.tenant?.domain && (
                          <span className="text-xs text-gray-500">({userData.tenant.domain})</span>
                        )}
                      </div>
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge variant="default">{t('users.status.active')}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-4 w-4 text-gray-500" />
                      <span className="text-sm">
                        {formatInUserTimezone(
                          new Date().toISOString(),
                          userData.timezone || 'UTC',
                          'MMMM dd, yyyy'
                        )}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          handleEdit(userData)
                          setIsCreateDialogOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(userData.id)}
                        disabled={userData.id === user?.id}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Confirm Dialog */}
      {confirmDialog && (
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          variant="destructive"
          confirmText={t('common.delete')}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </div>
  )
}
