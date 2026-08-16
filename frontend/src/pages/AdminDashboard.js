import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { adminAPI } from '../services/api';
import {
  FiShield,
  FiSearch,
  FiRefreshCw,
  FiLogOut,
  FiUserCheck,
  FiUserX,
  FiTrash2,
  FiKey
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const roleBadgeClass = (role) => {
  const normalized = (role || '').toLowerCase();
  if (normalized === 'admin') return 'bg-violet-100 text-violet-700';
  if (normalized === 'instructor') return 'bg-sky-100 text-sky-700';
  return 'bg-emerald-100 text-emerald-700';
};

const statusBadgeClass = (isActive) =>
  isActive ? 'bg-green-100 text-green-700' : 'bg-rose-100 text-rose-700';

const normalizeIsActive = (value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'n', 'off', ''].includes(normalized)) return false;
  }
  return Boolean(value);
};

const credentialPreview = (item) => {
  const passwordSet = item?.credentials?.password_set;
  const hashPreview = item?.credentials?.password_hash_preview || '-';

  if (!passwordSet) {
    return 'Password not set';
  }

  return `Password: ${hashPreview}`;
};

const AdminDashboard = () => {
  const { user, logout, isAdmin } = useAuth();

  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bulkActivating, setBulkActivating] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [filterRole, setFilterRole] = useState('all');
  const [search, setSearch] = useState('');

  const displayName =
    user?.full_name || user?.name || user?.email?.split('@')?.[0] || 'Super Admin';

  const queryParams = useMemo(() => {
    const params = {};
    if (filterRole && filterRole !== 'all') {
      params.role = filterRole;
    }
    if (search.trim()) {
      params.search = search.trim();
    }
    return params;
  }, [filterRole, search]);

  const inactiveUsersCount = useMemo(
    () => users.filter((item) => !normalizeIsActive(item.is_active)).length,
    [users]
  );

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    fetchAdminData();
  }, [filterRole, isAdmin]);

  const fetchAdminData = async () => {
    if (!loading) {
      setRefreshing(true);
    }

    try {
      const [summaryRes, usersRes] = await Promise.all([
        adminAPI.getSummary(),
        adminAPI.getUsers(queryParams)
      ]);

      setSummary(summaryRes.data?.summary || null);
      setUsers(usersRes.data?.users || []);
    } catch (error) {
      console.error('Failed to load admin data:', error);
      toast.error(error.response?.data?.error || 'Failed to load admin data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSearchSubmit = async (event) => {
    event.preventDefault();
    await fetchAdminData();
  };

  const handleSetUserStatus = async (targetUser, nextIsActive) => {
    const currentStatus = normalizeIsActive(targetUser.is_active);
    if (currentStatus === nextIsActive) {
      return;
    }

    const targetName = targetUser.full_name || targetUser.email || 'this user';
    const confirmationMessage = nextIsActive
      ? `Are you sure you want to activate ${targetName}?`
      : `Are you sure you want to deactivate ${targetName}?`;

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    setUpdatingId(targetUser.id);
    try {
      await adminAPI.updateUserStatus(targetUser.id, nextIsActive);
      toast.success(nextIsActive ? 'User activated successfully' : 'User deactivated successfully');
      await fetchAdminData();
    } catch (error) {
      console.error('Failed to update status:', error);
      toast.error(error.response?.data?.error || 'Failed to update user status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRoleChange = async (targetUser, nextRole) => {
    if (!nextRole || nextRole === targetUser.role) {
      return;
    }

    setUpdatingId(targetUser.id);
    try {
      await adminAPI.updateUser(targetUser.id, { role: nextRole });
      toast.success('Role updated successfully');
      await fetchAdminData();
    } catch (error) {
      console.error('Failed to update role:', error);
      toast.error(error.response?.data?.error || 'Failed to update role');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetPassword = async (targetUser) => {
    const targetName = targetUser.full_name || targetUser.email || 'this user';
    const newPassword = window.prompt(`Set a new password for ${targetName}:`);

    if (!newPassword) {
      return;
    }

    setUpdatingId(targetUser.id);
    try {
      await adminAPI.resetUserPassword(targetUser.id, newPassword);
      toast.success('Password reset successfully');
      await fetchAdminData();
    } catch (error) {
      console.error('Failed to reset password:', error);
      toast.error(error.response?.data?.error || 'Failed to reset password');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleActivateAllInactive = async () => {
    if (inactiveUsersCount === 0) {
      toast.error('No inactive users to activate.');
      return;
    }

    const confirmed = window.confirm(
      `Activate all ${inactiveUsersCount} inactive users in the current view?`
    );

    if (!confirmed) {
      return;
    }

    setBulkActivating(true);
    try {
      const response = await adminAPI.activateAllInactive(queryParams);
      const activatedCount = response?.data?.activated_count ?? 0;

      toast.success(
        activatedCount > 0
          ? `${activatedCount} user${activatedCount > 1 ? 's' : ''} activated successfully`
          : 'No inactive users found'
      );

      await fetchAdminData();
    } catch (error) {
      console.error('Failed to activate inactive users:', error);
      toast.error(error.response?.data?.error || 'Failed to activate users');
    } finally {
      setBulkActivating(false);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (normalizeIsActive(targetUser.is_active)) {
      toast.error('Deactivate the user before deleting.');
      return;
    }

    const targetName = targetUser.full_name || targetUser.email || 'this user';
    const confirmed = window.confirm(
      `Permanently delete ${targetName} (${targetUser.email || 'no email'})?\n\nThis cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setUpdatingId(targetUser.id);
    try {
      await adminAPI.deleteUser(targetUser.id);
      toast.success('User deleted successfully');
      await fetchAdminData();
    } catch (error) {
      console.error('Failed to delete user:', error);
      toast.error(error.response?.data?.error || 'Failed to delete user');
    } finally {
      setUpdatingId(null);
    }
  };

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-gray-900">
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 bg-white border-r border-gray-200 flex-col">
        <div className="px-6 py-5 border-b border-gray-200">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#c99700]">Thinkshell</h1>
        </div>

        <nav className="flex-1 px-4 py-5 space-y-2">
          <Link
            to="/admin/dashboard"
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-800 bg-[#f5efd9] rounded-lg"
          >
            <FiShield className="h-4 w-4 text-[#c99700]" />
            Admin Console
          </Link>

          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <FiLogOut className="h-4 w-4" />
            Logout
          </button>
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-[#f0de9b] text-[#8c6b00] text-sm font-semibold flex items-center justify-center">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">{displayName}</p>
              <p className="text-xs text-gray-500">Admin</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="ml-0 md:ml-60 px-4 py-4 lg:px-8 lg:py-6">
        <div className="md:hidden mb-4 rounded-xl border border-gray-200 bg-white px-4 py-3 flex items-center justify-between">
          <p className="text-lg font-bold text-[#c99700]">Thinkshell</p>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-gray-700 rounded-md hover:bg-gray-100"
          >
            <FiLogOut className="h-4 w-4" />
            Logout
          </button>
        </div>

        <section className="mb-5">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Admin Control Panel</h2>
          <p className="text-sm text-gray-600 mt-1">
            Manage instructor/student credentials and account access centrally.
          </p>
        </section>

        {loading ? (
          <div className="min-h-[220px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-gray-300 border-t-gray-700"></div>
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
              <article className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] uppercase text-gray-500">Total Users</p>
                <p className="text-3xl font-bold mt-1">{summary?.total_users ?? 0}</p>
              </article>
              <article className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] uppercase text-gray-500">Students</p>
                <p className="text-3xl font-bold mt-1">{summary?.total_students ?? 0}</p>
              </article>
              <article className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] uppercase text-gray-500">Instructors</p>
                <p className="text-3xl font-bold mt-1">{summary?.total_instructors ?? 0}</p>
              </article>
              <article className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] uppercase text-gray-500">Active</p>
                <p className="text-3xl font-bold mt-1">{summary?.active_users ?? 0}</p>
              </article>
              <article className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-[11px] uppercase text-gray-500">Admins</p>
                <p className="text-3xl font-bold mt-1">{summary?.total_admins ?? 0}</p>
              </article>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
              <div className="p-4 border-b border-gray-200 flex flex-col xl:flex-row xl:items-center gap-3 xl:justify-between">
                <form onSubmit={handleSearchSubmit} className="flex w-full xl:max-w-md gap-2">
                  <div className="relative flex-1">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by name or email"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-black text-white text-sm font-medium hover:bg-gray-800 transition"
                  >
                    Search
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={filterRole}
                    onChange={(e) => setFilterRole(e.target.value)}
                    className="px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    <option value="all">All Roles</option>
                    <option value="student">Students</option>
                    <option value="instructor">Instructors</option>
                    <option value="admin">Admins</option>
                  </select>

                  <button
                    onClick={fetchAdminData}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 text-sm text-gray-700 bg-white hover:bg-gray-50 transition"
                  >
                    <FiRefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>

                  <button
                    onClick={handleActivateAllInactive}
                    disabled={bulkActivating || inactiveUsersCount === 0}
                    className={`px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                      bulkActivating || inactiveUsersCount === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                        : 'bg-gray-800 text-white hover:bg-black'
                    }`}
                  >
                    {bulkActivating ? 'Activating...' : 'Activate All'} ({inactiveUsersCount})
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Name</th>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Email</th>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Role</th>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Status</th>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Credential Access</th>
                      <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-500">
                          No users match your filters.
                        </td>
                      </tr>
                    ) : (
                      users.map((item) => {
                        const isActive = normalizeIsActive(item.is_active);
                        const itemId = item.id || item._id;
                        const isUpdating = updatingId === itemId;
                        const isCurrentUser = String(itemId) === String(user?.id);

                        return (
                          <tr key={itemId} className="align-top hover:bg-gray-50/80">
                            <td className="px-4 py-3">
                              <p className="font-medium text-gray-900">{item.full_name || 'User'}</p>
                            </td>
                            <td className="px-4 py-3 text-gray-600">{item.email || '-'}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-semibold ${roleBadgeClass(item.role)}`}>
                                  {(item.role || 'student').replace(/^\w/, (c) => c.toUpperCase())}
                                </span>
                                <select
                                  value={item.role || 'student'}
                                  onChange={(e) => handleRoleChange(item, e.target.value)}
                                  disabled={isUpdating}
                                  className="text-xs px-2 py-1.5 rounded-md border border-gray-300 bg-white"
                                >
                                  <option value="student">Student</option>
                                  <option value="instructor">Instructor</option>
                                  <option value="admin">Admin</option>
                                </select>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-semibold ${statusBadgeClass(isActive)}`}>
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-600">
                              <p>{credentialPreview(item)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  disabled={isUpdating || isCurrentUser}
                                  onClick={() => handleSetUserStatus(item, !isActive)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                                    isUpdating || isCurrentUser
                                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                      : isActive
                                      ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                      : 'bg-green-50 text-green-700 hover:bg-green-100'
                                  }`}
                                  title={isCurrentUser ? 'You cannot deactivate your own account' : ''}
                                >
                                  {isActive ? <FiUserX className="h-3.5 w-3.5" /> : <FiUserCheck className="h-3.5 w-3.5" />}
                                  {isCurrentUser ? 'Current User' : isActive ? 'Deactivate' : 'Activate'}
                                </button>

                                <button
                                  disabled={isUpdating}
                                  onClick={() => handleResetPassword(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                                >
                                  <FiKey className="h-3.5 w-3.5" />
                                  Reset Password
                                </button>

                                <button
                                  disabled={isUpdating || isCurrentUser || isActive}
                                  onClick={() => handleDeleteUser(item)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                                    isUpdating || isCurrentUser || isActive
                                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                      : 'bg-red-600 text-white hover:bg-red-700'
                                  }`}
                                  title={
                                    isCurrentUser
                                      ? 'You cannot delete your own account'
                                      : isActive
                                      ? 'Deactivate user before deleting'
                                      : 'Delete user permanently'
                                  }
                                >
                                  <FiTrash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
