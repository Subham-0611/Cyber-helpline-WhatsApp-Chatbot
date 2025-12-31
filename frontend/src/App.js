import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import {
  Container, AppBar, Toolbar, Typography, Button, Table, TableBody, TableCell,
  TableHead, TableRow, CircularProgress, Alert, TextField, Box, Paper, Card,
  CardContent, Grid, Chip, IconButton, Tooltip, Avatar, Dialog, DialogTitle,
  DialogContent, DialogActions, Divider, Link, Select, MenuItem, FormControl,
  InputLabel, Snackbar
} from '@mui/material';
import {
  Shield, FileDownload, Refresh, Logout, Person, Phone, Description,
  CheckCircle, Pending, Lock, Visibility, Close, Email, CalendarToday,
  LocationOn, Business, Article, Edit, Save
} from '@mui/icons-material';
import io from 'socket.io-client';
import axios from 'axios';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1e40af',
      light: '#3b82f6',
      dark: '#1e3a8a',
    },
    secondary: {
      main: '#7c3aed',
    },
    background: {
      default: '#f8fafc',
      paper: '#ffffff',
    },
    success: {
      main: '#10b981',
    },
    warning: {
      main: '#f59e0b',
    },
    error: {
      main: '#ef4444',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h5: {
      fontWeight: 700,
    },
    h6: {
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 8,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        },
      },
    },
  },
});

const socket = io('http://localhost:5000');
const API_BASE = 'http://localhost:5000/api';

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await axios.post(`${API_BASE}/login`, { email, password });
      localStorage.setItem('token', data.token);
      onLogin(data.token);
      setError('');
    } catch (err) {
      setError('Invalid credentials');
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
      }}
    >
      <Container component="main" maxWidth="xs">
        <Paper
          elevation={24}
          sx={{
            padding: 4,
            borderRadius: 4,
            background: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <Avatar
              sx={{
                width: 64,
                height: 64,
                margin: '0 auto',
                bgcolor: 'primary.main',
                mb: 2,
              }}
            >
              <Shield sx={{ fontSize: 36 }} />
            </Avatar>
            <Typography component="h1" variant="h5" gutterBottom>
              Cyber Helpline 1930
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Admin Dashboard Login
            </Typography>
          </Box>

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <TextField
              margin="normal"
              required
              fullWidth
              id="email"
              label="Email Address"
              name="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              sx={{ mb: 2 }}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              name="password"
              label="Password"
              type="password"
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              sx={{ mb: 2 }}
            />
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              startIcon={<Lock />}
              sx={{
                py: 1.5,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5568d3 0%, #654093 100%)',
                },
              }}
            >
              Sign In
            </Button>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
};

const ComplaintDetailDialog = ({ open, onClose, complaint, onStatusUpdate }) => {
  const [editingStatus, setEditingStatus] = useState(false);
  const [newStatus, setNewStatus] = useState('');

  useEffect(() => {
    if (complaint) {
      setNewStatus(complaint.status || 'Pending');
    }
  }, [complaint]);

  if (!complaint) return null;

  const handleSaveStatus = async () => {
    await onStatusUpdate(complaint._id, newStatus);
    setEditingStatus(false);
  };

  const DetailItem = ({ icon, label, value }) => (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
        {icon}
        <Typography variant="caption" color="text.secondary" sx={{ ml: 1, fontWeight: 600 }}>
          {label}
        </Typography>
      </Box>
      <Typography variant="body1" sx={{ ml: 4 }}>
        {value || 'N/A'}
      </Typography>
    </Box>
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Shield sx={{ mr: 2 }} />
          <Typography variant="h6">Complaint Details</Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'white' }}>
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ mt: 2 }}>
        {/* Ticket & Status Section */}
        <Card sx={{ mb: 3, bgcolor: 'primary.light', color: 'white' }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ opacity: 0.9 }}>Ticket Number</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{complaint.ticket}</Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" sx={{ opacity: 0.9, mb: 1, display: 'block' }}>
                  Status
                </Typography>
                {editingStatus ? (
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <FormControl size="small" sx={{ minWidth: 150, bgcolor: 'white', borderRadius: 1 }}>
                      <Select
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                      >
                        <MenuItem value="Pending">Pending</MenuItem>
                        <MenuItem value="In Progress">In Progress</MenuItem>
                        <MenuItem value="Resolved">Resolved</MenuItem>
                        <MenuItem value="Rejected">Rejected</MenuItem>
                      </Select>
                    </FormControl>
                    <IconButton
                      size="small"
                      onClick={handleSaveStatus}
                      sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                    >
                      <Save />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => {
                        setEditingStatus(false);
                        setNewStatus(complaint.status || 'Pending');
                      }}
                      sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                    >
                      <Close />
                    </IconButton>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Chip
                      label={complaint.status || 'Pending'}
                      sx={{
                        bgcolor: 'white',
                        color: 'primary.main',
                        fontWeight: 600
                      }}
                    />
                    <IconButton
                      size="small"
                      onClick={() => setEditingStatus(true)}
                      sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white' }}
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                  </Box>
                )}
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Fraud Type */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
            Fraud Information
          </Typography>
          <DetailItem
            icon={<Article color="action" />}
            label="Fraud Type"
            value={complaint.fraud_type}
          />
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Personal Information */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
            Personal Information
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Person color="action" />}
                label="Name"
                value={complaint.personal?.name}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Person color="action" />}
                label="Father's Name"
                value={complaint.personal?.father}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<CalendarToday color="action" />}
                label="Date of Birth"
                value={complaint.personal?.dob}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Person color="action" />}
                label="Gender"
                value={complaint.personal?.gender}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Phone color="action" />}
                label="Phone Number"
                value={complaint.personal?.phone}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Email color="action" />}
                label="Email Address"
                value={complaint.personal?.email}
              />
            </Grid>
          </Grid>
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Address Information */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
            Address Information
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<LocationOn color="action" />}
                label="Village"
                value={complaint.personal?.village}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<LocationOn color="action" />}
                label="Post Office"
                value={complaint.personal?.po}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<Business color="action" />}
                label="Police Station"
                value={complaint.personal?.ps}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<LocationOn color="action" />}
                label="District"
                value={complaint.personal?.district}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DetailItem
                icon={<LocationOn color="action" />}
                label="PIN Code"
                value={complaint.personal?.pin}
              />
            </Grid>
          </Grid>
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Documents Section */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
            Submitted Documents
          </Typography>
          {complaint.documents && complaint.documents.length > 0 ? (
            <Grid container spacing={2}>
              {complaint.documents.map((doc, index) => (
                <Grid item xs={12} key={index}>
                  <Card variant="outlined">
                    <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Description color="primary" sx={{ mr: 2 }} />
                        <Typography variant="body2">Document {index + 1}</Typography>
                      </Box>
                      <Link href={doc} target="_blank" rel="noopener">
                        <Button variant="outlined" size="small" startIcon={<Visibility />}>
                          View
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Alert severity="info">No documents submitted</Alert>
          )}
        </Box>

        {/* Timestamp */}
        <Box sx={{ mt: 3, p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Submitted on: {new Date(complaint.timestamp).toLocaleString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Typography>
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const Dashboard = () => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) return;
    fetchComplaints();
    socket.on('new-complaint', (newComp) => {
      setComplaints((prev) => [newComp, ...prev]);
    });
    return () => socket.off('new-complaint');
  }, [token]);

  const fetchComplaints = async () => {
    try {
      const { data } = await axios.get(`${API_BASE}/complaints`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setComplaints(data);
      setError('');
    } catch (err) {
      setError('Failed to fetch complaints');
    }
    setLoading(false);
  };

  const handleStatusUpdate = async (complaintId, newStatus) => {
    try {
      await axios.patch(
        `${API_BASE}/complaints/${complaintId}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Update local state
      setComplaints(prev =>
        prev.map(c => c._id === complaintId ? { ...c, status: newStatus } : c)
      );

      // Update selected complaint if it's open
      if (selectedComplaint && selectedComplaint._id === complaintId) {
        setSelectedComplaint({ ...selectedComplaint, status: newStatus });
      }

      setSnackbar({
        open: true,
        message: 'Status updated successfully!',
        severity: 'success'
      });
    } catch (err) {
      setSnackbar({
        open: true,
        message: 'Failed to update status',
        severity: 'error'
      });
    }
  };

  const handleViewDetails = (complaint) => {
    setSelectedComplaint(complaint);
    setDetailDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDetailDialogOpen(false);
    setSelectedComplaint(null);
  };

  const exportCSV = () => {
    window.open(`${API_BASE}/export/csv`, '_blank');
  };

  const exportJSON = () => {
    window.open(`${API_BASE}/export/json`, '_blank');
  };

  const logout = () => {
    localStorage.removeItem('token');
    window.location.href = '/login';
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'resolved':
        return 'success';
      case 'pending':
        return 'warning';
      case 'in progress':
        return 'info';
      case 'rejected':
        return 'error';
      default:
        return 'default';
    }
  };

  if (loading)
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        }}
      >
        <CircularProgress size={60} sx={{ color: 'white' }} />
      </Box>
    );
  if (!token) return <Navigate to="/login" />;

  const stats = [
    {
      title: 'Total Complaints',
      value: complaints.length,
      icon: <Description />,
      color: '#3b82f6',
    },
    {
      title: 'Pending',
      value: complaints.filter((c) => c.status?.toLowerCase() === 'pending').length,
      icon: <Pending />,
      color: '#f59e0b',
    },
    {
      title: 'Resolved',
      value: complaints.filter((c) => c.status?.toLowerCase() === 'resolved').length,
      icon: <CheckCircle />,
      color: '#10b981',
    },
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        }}
      >
        <Toolbar>
          <Shield sx={{ mr: 2 }} />
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700 }}>
            Cyber Helpline 1930
          </Typography>
          <Tooltip title="Export CSV">
            <IconButton color="inherit" onClick={exportCSV}>
              <FileDownload />
            </IconButton>
          </Tooltip>
          <Button
            color="inherit"
            onClick={exportJSON}
            startIcon={<FileDownload />}
            sx={{ mx: 1 }}
          >
            Export JSON
          </Button>
          <Tooltip title="Refresh">
            <IconButton color="inherit" onClick={fetchComplaints}>
              <Refresh />
            </IconButton>
          </Tooltip>
          <Tooltip title="Logout">
            <IconButton color="inherit" onClick={logout}>
              <Logout />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" sx={{ mb: 3, fontWeight: 700, color: 'text.primary' }}>
          Dashboard Overview
        </Typography>

        <Grid container spacing={3} sx={{ mb: 4 }}>
          {stats.map((stat, index) => (
            <Grid item xs={12} sm={6} md={4} key={index}>
              <Card
                sx={{
                  background: `linear-gradient(135deg, ${stat.color} 0%, ${stat.color}dd 100%)`,
                  color: 'white',
                  transition: 'transform 0.2s',
                  '&:hover': {
                    transform: 'translateY(-4px)',
                  },
                }}
              >
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Avatar
                      sx={{
                        bgcolor: 'rgba(255, 255, 255, 0.2)',
                        mr: 2,
                      }}
                    >
                      {stat.icon}
                    </Avatar>
                    <Typography variant="h4" sx={{ fontWeight: 700 }}>
                      {stat.value}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    {stat.title}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Card sx={{ borderRadius: 3 }}>
          <CardContent sx={{ p: 0 }}>
            <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Recent Complaints
              </Typography>
            </Box>
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'grey.50' }}>
                    <TableCell sx={{ fontWeight: 600 }}>Ticket ID</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Fraud Type</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Documents</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {complaints.map((comp) => (
                    <TableRow
                      key={comp._id}
                      sx={{
                        '&:hover': { bgcolor: 'grey.50' },
                        transition: 'background-color 0.2s',
                      }}
                    >
                      <TableCell>
                        <Chip
                          label={comp.ticket}
                          size="small"
                          sx={{
                            bgcolor: 'primary.light',
                            color: 'white',
                            fontWeight: 600,
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Person sx={{ mr: 1, color: 'text.secondary', fontSize: 20 }} />
                          {comp.personal?.name || 'N/A'}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Phone sx={{ mr: 1, color: 'text.secondary', fontSize: 20 }} />
                          {comp.personal?.phone || 'N/A'}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {comp.fraud_type || 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={comp.status || 'Pending'}
                          color={getStatusColor(comp.status)}
                          size="small"
                          sx={{ fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          icon={<Description />}
                          label={
                            comp.documents?.length > 0
                              ? `${comp.documents.length} files`
                              : 'None'
                          }
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(comp.timestamp).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Tooltip title="View Details">
                          <IconButton
                            color="primary"
                            size="small"
                            onClick={() => handleViewDetails(comp)}
                            sx={{
                              bgcolor: 'primary.light',
                              color: 'white',
                              '&:hover': {
                                bgcolor: 'primary.main',
                              }
                            }}
                          >
                            <Visibility />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
            {complaints.length === 0 && (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Shield sx={{ fontSize: 64, color: 'grey.300', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">
                  No complaints registered yet
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  New complaints will appear here in real-time
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>
      </Container>

      <ComplaintDetailDialog
        open={detailDialogOpen}
        onClose={handleCloseDialog}
        complaint={selectedComplaint}
        onStatusUpdate={handleStatusUpdate}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));

  return (
    <ThemeProvider theme={theme}>
      <Router>
        <Routes>
          <Route
            path="/login"
            element={
              <Login
                onLogin={(token) => {
                  setIsLoggedIn(true);
                  window.location.href = '/dashboard';
                }}
              />
            }
          />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route
            path="/"
            element={
              isLoggedIn ? <Navigate to="/dashboard" /> : <Navigate to="/login" />
            }
          />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;