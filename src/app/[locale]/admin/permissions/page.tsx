'use client'

import { useState } from 'react'
// import { useAuth } from '@/lib/auth-context'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, UserCheck, UserX, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useAdminUsers,
  useAddPermission,
  useRemovePermission,
  UserWithPermissions,
} from '@/hooks/use-admin-permissions'

type Permission = UserWithPermissions['permissions'][number]

export default function PermissionsPage() {
  const t = useTranslations()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedUser, setSelectedUser] = useState<UserWithPermissions | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedPermission, setSelectedPermission] = useState<Permission | ''>('')

  const { data: users = [], isLoading } = useAdminUsers()
  const addPermissionMutation = useAddPermission()
  const removePermissionMutation = useRemovePermission()

  const handleAddPermission = async () => {
    if (!selectedUser || !selectedPermission) return

    try {
      await addPermissionMutation.mutateAsync({
        userId: selectedUser.id,
        permission: selectedPermission as never,
      })
      toast.success(t('admin.permissions.permissionAddedSuccess'))
      setDialogOpen(false)
      setSelectedPermission('')
    } catch {
      toast.error(t('admin.permissions.failedToAddPermission'))
    }
  }

  const handleRemovePermission = async (userId: string, permission: Permission) => {
    try {
      await removePermissionMutation.mutateAsync({ userId, permission: permission as never })
      toast.success(t('admin.permissions.permissionRemovedSuccess'))
    } catch {
      toast.error(t('admin.permissions.failedToRemovePermission'))
    }
  }

  const filteredUsers = users.filter(
    (user) =>
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchQuery.toLowerCase())
  )
  const permissionOptions: Permission[] = Array.from(
    new Set(users.flatMap((u) => u.permissions as Permission[]))
  )

  const getPermissionBadgeColor = (permission: string) => {
    const colors = [
      'bg-blue-100 text-blue-800',
      'bg-green-100 text-green-800',
      'bg-gray-100 text-gray-800',
    ]
    const index = permission.length % colors.length
    return colors[index]
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">{t('admin.permissions.title')}</h1>
        <p className="mt-2 text-gray-600">{t('admin.permissions.description')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.permissions.users')}</CardTitle>
          <CardDescription>{t('admin.permissions.usersDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <Input
                placeholder={t('admin.permissions.searchUsersPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.permissions.user')}</TableHead>
                  <TableHead>{t('admin.permissions.role')}</TableHead>
                  <TableHead>{t('admin.permissions.permissions')}</TableHead>
                  <TableHead className="text-right">{t('admin.permissions.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Skeleton className="h-4 w-4 rounded-full" />
                        <Skeleton className="h-4 w-32" />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center">
                      {t('admin.permissions.noUsersFound')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : u.email}
                          </div>
                          <div className="text-muted-foreground text-sm">{u.email}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{u.role.replace('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.role === 'SYSTEM_ADMIN' ? (
                            <Badge variant="secondary">
                              {t('admin.permissions.allPermissions')}
                            </Badge>
                          ) : u.permissions.length > 0 ? (
                            u.permissions.map((permission) => (
                              <div key={permission} className="flex items-center gap-1">
                                <Badge className={getPermissionBadgeColor(permission)}>
                                  {permission.replace('_', ' ')}
                                </Badge>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleRemovePermission(u.id, permission)}
                                  className="h-6 w-6 p-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                                  disabled={removePermissionMutation.isPending}
                                >
                                  <UserX className="h-3 w-3" />
                                </Button>
                              </div>
                            ))
                          ) : (
                            <span className="text-muted-foreground text-sm">
                              {t('admin.permissions.noPermissions')}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {u.role !== 'SYSTEM_ADMIN' && (
                          <Dialog
                            open={dialogOpen && selectedUser?.id === u.id}
                            onOpenChange={(open) => {
                              setDialogOpen(open)
                              if (open) setSelectedUser(u)
                              else setSelectedPermission('')
                            }}
                          >
                            <DialogTrigger asChild>
                              <Button size="sm" variant="outline">
                                <Plus className="mr-1 h-4 w-4" />
                                {t('admin.permissions.add')}
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>{t('admin.permissions.addPermission')}</DialogTitle>
                                <DialogDescription>
                                  {t('admin.permissions.grantPermissionsTo', { email: u.email })}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="py-4">
                                <Select
                                  value={selectedPermission}
                                  onValueChange={(value) =>
                                    setSelectedPermission(value as Permission)
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue
                                      placeholder={t('admin.permissions.selectPermission')}
                                    />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {permissionOptions.map((perm) => {
                                      const isDisabled = u.permissions.includes(perm as never)
                                      return (
                                        <SelectItem key={perm} value={perm} disabled={isDisabled}>
                                          {perm.replace('_', ' ')}
                                          {u.permissions.includes(perm as never) &&
                                            ` (${t('admin.permissions.alreadyGranted')})`}
                                        </SelectItem>
                                      )
                                    })}
                                  </SelectContent>
                                </Select>
                              </div>
                              <DialogFooter>
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setDialogOpen(false)
                                    setSelectedPermission('')
                                  }}
                                >
                                  {t('common.cancel')}
                                </Button>
                                <Button
                                  onClick={handleAddPermission}
                                  disabled={!selectedPermission || addPermissionMutation.isPending}
                                >
                                  {addPermissionMutation.isPending
                                    ? t('admin.permissions.granting')
                                    : t('admin.permissions.grantPermission')}
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>{t('admin.permissions.availablePermissions')}</CardTitle>
          <CardDescription>
            {t('admin.permissions.availablePermissionsDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {permissionOptions.map((permission) => (
              <div key={permission} className="flex items-start space-x-3">
                <UserCheck className="mt-0.5 h-5 w-5 text-blue-600" />
                <div>
                  <h3 className="font-medium">{permission.replace('_', ' ')}</h3>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
