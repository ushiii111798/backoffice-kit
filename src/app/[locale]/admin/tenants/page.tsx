'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useTranslations } from 'next-intl'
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
import { Plus, Edit, Trash2, Building2, Users, Calendar, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  useTenants,
  useCreateTenant,
  useUpdateTenant,
  type CreateTenantRequest,
  type UpdateTenantRequest,
  type Tenant,
} from '@/hooks/use-admin'

interface TenantFormData {
  name: string
  domain: string
}

export default function TenantsPage() {
  const t = useTranslations()
  const { user } = useAuth()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null)
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    onConfirm: () => void
  } | null>(null)
  const [formData, setFormData] = useState<TenantFormData>({
    name: '',
    domain: '',
  })

  // Use React Query hooks
  const { data: tenantsData, isLoading } = useTenants()
  const tenants = tenantsData?.tenants || []

  const createTenantMutation = useCreateTenant()
  const updateTenantMutation = useUpdateTenant(editingTenantId || '')

  const resetForm = () => {
    setFormData({
      name: '',
      domain: '',
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      if (editingTenant) {
        const updateData: UpdateTenantRequest = {
          name: formData.name,
          domain: formData.domain,
        }
        await updateTenantMutation.mutateAsync(updateData)
        setEditingTenant(null)
        setEditingTenantId(null)
        resetForm()
        setIsCreateDialogOpen(false)
        toast.success(t('admin.tenants.tenantUpdatedSuccess'))
      } else {
        const createData: CreateTenantRequest = {
          name: formData.name,
          domain: formData.domain,
        }
        await createTenantMutation.mutateAsync(createData)
        resetForm()
        setIsCreateDialogOpen(false)
        toast.success(t('admin.tenants.tenantCreatedSuccess'))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('errors.genericError'))
    }
  }

  const handleEdit = (tenant: Tenant) => {
    setEditingTenant(tenant)
    setEditingTenantId(tenant.id)
    setFormData({
      name: tenant.name,
      domain: tenant.domain || '',
    })
  }

  const handleDeleteConfirm = async (tenantId: string) => {
    try {
      const response = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error(t('admin.tenants.failedToDeleteTenant'))
      }

      toast.success(t('admin.tenants.tenantDeletedSuccess'))
      // Refetch tenants data
      window.location.reload()
    } catch {
      toast.error(t('admin.tenants.failedToDeleteTenant'))
    }
    setConfirmDialog(null)
  }

  const handleDelete = (tenantId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: t('admin.tenants.deleteTenant'),
      message: t('admin.tenants.deleteConfirmation'),
      onConfirm: () => handleDeleteConfirm(tenantId),
    })
  }

  // Redirect non-system admins
  if (user?.role !== 'SYSTEM_ADMIN') {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Building2 className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            {t('admin.tenants.accessDenied')}
          </h3>
          <p className="mt-1 text-sm text-gray-500">{t('admin.tenants.accessDeniedMessage')}</p>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">{t('admin.tenants.loadingTenants')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('admin.tenants.title')}</h1>
          <p className="text-gray-600">{t('admin.tenants.description')}</p>
        </div>
        <Dialog
          open={isCreateDialogOpen || !!editingTenant}
          onOpenChange={(open) => {
            if (!open) {
              setIsCreateDialogOpen(false)
              setEditingTenant(null)
              resetForm()
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                resetForm()
                setEditingTenant(null)
                setIsCreateDialogOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('admin.tenants.addTenant')}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>
                {editingTenant ? t('admin.tenants.editTenant') : t('admin.tenants.createNewTenant')}
              </DialogTitle>
              <DialogDescription>
                {editingTenant
                  ? t('admin.tenants.updateTenantDescription')
                  : t('admin.tenants.addTenantDescription')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">{t('admin.tenants.fields.name')}</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Acme Corp"
                  required
                />
              </div>
              <div>
                <Label htmlFor="domain">
                  {t('admin.tenants.fields.domain')} ({t('common.optional')})
                </Label>
                <Input
                  id="domain"
                  value={formData.domain}
                  onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                  placeholder="acme.com"
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreateDialogOpen(false)
                    setEditingTenant(null)
                    resetForm()
                  }}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={createTenantMutation.isPending || updateTenantMutation.isPending}
                >
                  {editingTenant ? t('common.save') : t('common.configure')}{' '}
                  {t('admin.navigation.tenants')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.navigation.tenants')}</CardTitle>
          <CardDescription>{t('admin.tenants.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.tenants.fields.name')}</TableHead>
                <TableHead>{t('admin.tenants.fields.domain')}</TableHead>
                <TableHead>{t('admin.navigation.users')}</TableHead>
                <TableHead>{t('common.created')}</TableHead>
                <TableHead>{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center space-x-2">
                      <Building2 className="h-4 w-4 text-gray-500" />
                      <span>{tenant.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>{tenant.domain || '—'}</TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Users className="h-4 w-4 text-gray-500" />
                      <span>{tenant._count?.users || 0}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-4 w-4 text-gray-500" />
                      <span>{new Date(tenant.createdAt).toLocaleDateString()}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          handleEdit(tenant)
                          setIsCreateDialogOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(`/admin/tenants/${tenant.id}/saml`, '_blank')}
                        title="Configure SAML"
                      >
                        <Shield className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(tenant.id)}
                        disabled={(tenant._count?.users || 0) > 0}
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
