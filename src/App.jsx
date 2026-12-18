import { useState, useEffect } from "react";

import {
  Search,
  Plus,
  MapPin,
  Mail,
  ImagePlus,
  Filter,
  LayoutDashboard,
  Home,
  Package,
  CheckCircle,
  Layers,
  Trash2,
  LogIn,
  LogOut
} from "lucide-react";

import {
  tablesDB,
  storage,
  account,
  functions,
  ID,
  DATABASE_ID,
  TABLE_ID,
  BUCKET_ID,
  FUNCTION_ID
} from "./appwrite";

import "./App.css";

const ADMIN_EMAIL = "aaryajain847@gmail.com";

function App() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Lost");
  const [currentPage, setCurrentPage] = useState("Home");

  // Admin states
  const [user, setUser] = useState(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const categories = [
    "All",
    "Electronics",
    "Books",
    "Bottle",
    "Accessories",
    "Other"
  ];

  const [form, setForm] = useState({
    name: "",
    category: "Other",
    location: "",
    email: "",
    description: "",
    image: null
  });

  // Fetch all items
  const fetchItems = async () => {
    try {
      setLoading(true);

      const response = await tablesDB.listRows({
        databaseId: DATABASE_ID,
        tableId: TABLE_ID
      });

      setItems(response.rows);

    } catch (err) {
      console.error(err);
      alert("Unable to load items: " + err.message);

    } finally {
      setLoading(false);
    }
  };

  // Check existing admin session
  const checkSession = async () => {
    try {
      const currentUser = await account.get();

      if (
        currentUser.email.toLowerCase() ===
        ADMIN_EMAIL.toLowerCase()
      ) {
        setUser(currentUser);
      } else {
        await account.deleteSession({
          sessionId: "current"
        });
      }

    } catch (err) {
      setUser(null);
    }
  };

  useEffect(() => {
    checkSession();
    fetchItems();
  }, []);

  // Admin Login
  const handleLogin = async (e) => {
    e.preventDefault();

    setLoginError("");
    setIsLoggingIn(true);

    try {
      await account.createEmailPasswordSession({
        email: loginEmail,
        password: loginPassword
      });

      const currentUser = await account.get();

      if (
        currentUser.email.toLowerCase() !==
        ADMIN_EMAIL.toLowerCase()
      ) {
        await account.deleteSession({
          sessionId: "current"
        });

        setLoginError("You are not authorized as Admin.");
        return;
      }

      setUser(currentUser);
      setLoginEmail("");
      setLoginPassword("");
      setCurrentPage("Dashboard");

      alert("Admin Login Successful!");

    } catch (err) {
      console.error(err);
      setLoginError("Invalid email or password. Please try again.");

    } finally {
      setIsLoggingIn(false);
    }
  };

  // Admin Logout
  const handleLogout = async () => {
    try {
      await account.deleteSession({
        sessionId: "current"
      });

      setUser(null);
      setCurrentPage("Home");

      alert("Logged out successfully!");

    } catch (err) {
      console.error(err);
      alert("Logout failed: " + err.message);
    }
  };

  // Add new item
  const addItem = async (e) => {
    e.preventDefault();

    let uploadedImageId = "";

    try {
      if (form.image) {
        const uploadedFile = await storage.createFile({
          bucketId: BUCKET_ID,
          fileId: ID.unique(),
          file: form.image
        });

        uploadedImageId = uploadedFile.$id;
      }

      await tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: TABLE_ID,
        rowId: ID.unique(),
        data: {
          itemName: form.name,
          category: form.category,
          location: form.location,
          email: form.email,
          description: form.description,
          status: "Lost",
          imageId: uploadedImageId,
          createdAt: new Date().toISOString()
        }
      });

      alert("Item reported successfully!");

      setForm({
        name: "",
        category: "Other",
        location: "",
        email: "",
        description: "",
        image: null
      });

      setShowForm(false);
      setActiveTab("Lost");
      setCategoryFilter("All");

      await fetchItems();

    } catch (err) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  // Claim item - Admin only through Appwrite Function
  const claimItem = async (id) => {
    if (!user) {
      alert("Only admin can perform this action.");
      return;
    }

    const confirmClaim = window.confirm(
      "Are you sure this item has been claimed?"
    );

    if (!confirmClaim) return;

    try {
      const execution = await functions.createExecution({
        functionId: FUNCTION_ID,
        body: JSON.stringify({
          action: "claim",
          rowId: id
        }),
        async: false
      });

      const result = JSON.parse(
        execution.responseBody || "{}"
      );

      if (!result.success) {
        throw new Error(
          result.message || "Claim failed"
        );
      }

      alert("Item marked as claimed!");

      await fetchItems();

    } catch (err) {
      console.error(err);
      alert("Unable to claim item: " + err.message);
    }
  };

  // Delete item - Admin only through Appwrite Function
  const deleteItem = async (id, imageId) => {
    if (!user) {
      alert("Only admin can delete items.");
      return;
    }

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this item permanently?"
    );

    if (!confirmDelete) return;

    try {
      const execution = await functions.createExecution({
        functionId: FUNCTION_ID,
        body: JSON.stringify({
          action: "delete",
          rowId: id,
          imageId: imageId || ""
        }),
        async: false
      });

      const result = JSON.parse(
        execution.responseBody || "{}"
      );

      if (!result.success) {
        throw new Error(
          result.message || "Delete failed"
        );
      }

      alert("Item deleted successfully!");

      await fetchItems();

    } catch (err) {
      console.error(err);
      alert("Unable to delete item: " + err.message);
    }
  };

  // Image URL
  const getImageUrl = (imageId) => {
    if (!imageId) return null;

    return storage.getFileView({
      bucketId: BUCKET_ID,
      fileId: imageId
    });
  };

  // Dashboard statistics
  const lostCount = items.filter(
    item => item.status === "Lost"
  ).length;

  const claimedCount = items.filter(
    item => item.status === "Claimed"
  ).length;

  const totalCategories = new Set(
    items.map(item => item.category)
  ).size;

  // Search and category filter
  const filteredItems = items.filter(item => {
    const matchesTab = item.status === activeTab;

    const matchesSearch = (
      (item.itemName || "") +
      (item.location || "") +
      (item.category || "")
    ).toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      categoryFilter === "All" ||
      item.category === categoryFilter;

    return matchesTab && matchesSearch && matchesCategory;
  });

  return (
    <div className="app">

      {/* NAVBAR */}
      <nav>
        <h2>
          Campus<span>Find.</span>
        </h2>

        <div style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap"
        }}>

          <button onClick={() => setCurrentPage("Home")}>
            <Home size={17} /> Home
          </button>

          {user ? (
            <>
              <button onClick={() => setCurrentPage("Dashboard")}>
                <LayoutDashboard size={17} /> Dashboard
              </button>

              <button onClick={handleLogout}>
                <LogOut size={17} /> Logout
              </button>
            </>
          ) : (
            <button onClick={() => setCurrentPage("Login")}>
              <LogIn size={17} /> Admin Login
            </button>
          )}

          <button onClick={() => setShowForm(true)}>
            <Plus size={17} /> Report Item
          </button>

        </div>
      </nav>

      {/* HOME PAGE */}
      {currentPage === "Home" && (
        <>
          <section className="hero">

            <h1>
              Lost Something?<br />
              <span>Find It Here.</span>
            </h1>

            <p>
              A digital platform to report and find
              lost items in your college campus.
            </p>

            <button onClick={() => setShowForm(true)}>
              Report Lost Item
            </button>

          </section>

          <main>

            <h2>Campus Items</h2>

            <div style={{
              display: "flex",
              gap: "12px",
              margin: "20px 0",
              flexWrap: "wrap"
            }}>

              <button
                onClick={() => setActiveTab("Lost")}
                style={{
                  padding: "12px 20px",
                  background: activeTab === "Lost" ? "#222" : "#ddd",
                  color: activeTab === "Lost" ? "white" : "black",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer"
                }}
              >
                Lost Items ({lostCount})
              </button>

              <button
                onClick={() => setActiveTab("Claimed")}
                style={{
                  padding: "12px 20px",
                  background: activeTab === "Claimed" ? "#222" : "#ddd",
                  color: activeTab === "Claimed" ? "white" : "black",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer"
                }}
              >
                Claimed Items ({claimedCount})
              </button>

            </div>

            {/* SEARCH */}
            <div className="search">

              <Search />

              <input
                placeholder="Search keys, wallet, bottle..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />

            </div>

            {/* CATEGORY FILTER */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              margin: "20px 0",
              flexWrap: "wrap"
            }}>

              <Filter size={20} />

              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                style={{
                  padding: "12px",
                  borderRadius: "8px",
                  border: "1px solid #ccc",
                  cursor: "pointer"
                }}
              >

                {categories.map(category => (
                  <option key={category} value={category}>
                    {category === "All" ? "All Categories" : category}
                  </option>
                ))}

              </select>

            </div>

            {loading && <p>Loading items...</p>}

            {!loading && (
              <>

                <div className="grid">

                  {filteredItems.map(item => (
                    <div className="card" key={item.$id}>

                      {item.imageId ? (
                        <img
                          src={getImageUrl(item.imageId)}
                          alt={item.itemName}
                          style={{
                            width: "100%",
                            height: "180px",
                            objectFit: "cover",
                            borderRadius: "10px"
                          }}
                        />
                      ) : (
                        <div className="picture">
                          📦
                        </div>
                      )}

                      <small>
                        {item.status === "Claimed"
                          ? "CLAIMED ITEM"
                          : "LOST ITEM"}
                      </small>

                      <h3>{item.itemName}</h3>

                      <p>
                        <MapPin size={15} />
                        {item.location}
                      </p>

                      <p>{item.category}</p>

                      {item.description && (
                        <p>{item.description}</p>
                      )}

                      <p style={{ fontSize: "12px" }}>
                        Reported: {
                          item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString()
                            : "N/A"
                        }
                      </p>

                      <a href={`mailto:${item.email}`}>
                        <Mail size={15} /> Contact
                      </a>

                      {item.status === "Claimed" && (
                        <p style={{
                          color: "green",
                          fontWeight: "bold"
                        }}>
                          ✓ Successfully Claimed
                        </p>
                      )}

                    </div>
                  ))}

                </div>

                {filteredItems.length === 0 && (
                  <p>No items found in this category.</p>
                )}

              </>
            )}

          </main>
        </>
      )}

      {/* ADMIN LOGIN PAGE */}
      {currentPage === "Login" && (

        <main style={{
          maxWidth: "450px",
          margin: "70px auto",
          padding: "30px"
        }}>

          <div className="card">

            <h1 style={{ textAlign: "center" }}>
              Admin Login
            </h1>

            <p style={{ textAlign: "center" }}>
              Login to access CampusFind Dashboard.
            </p>

            <form onSubmit={handleLogin}>

              <label>Admin Email</label>

              <input
                type="email"
                placeholder="Enter admin email"
                required
                value={loginEmail}
                onChange={e => setLoginEmail(e.target.value)}
              />

              <label>Password</label>

              <input
                type="password"
                placeholder="Enter password"
                required
                value={loginPassword}
                onChange={e => setLoginPassword(e.target.value)}
              />

              {loginError && (
                <p style={{
                  color: "red",
                  margin: "10px 0"
                }}>
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                style={{
                  width: "100%",
                  marginTop: "15px"
                }}
              >
                {isLoggingIn ? "Logging in..." : "Login"}
              </button>

            </form>

            <button
              onClick={() => setCurrentPage("Home")}
              style={{ marginTop: "12px" }}
            >
              Back to Home
            </button>

          </div>

        </main>
      )}

      {/* ADMIN DASHBOARD */}
      {currentPage === "Dashboard" && (

        <main style={{ paddingTop: "35px" }}>

          {!user ? (

            <div className="card">
              <h2>Access Denied</h2>
              <p>Please login as admin first.</p>

              <button onClick={() => setCurrentPage("Login")}>
                Admin Login
              </button>
            </div>

          ) : (

            <>

              <h1>Admin Dashboard</h1>

              <p>
                Welcome, {user.email}
              </p>

              {/* STATISTICS */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "20px",
                margin: "30px 0"
              }}>

                <div className="card">
                  <Package size={30} />
                  <h3>Total Reported Items</h3>
                  <h1>{items.length}</h1>
                </div>

                <div className="card">
                  <Search size={30} />
                  <h3>Lost Items</h3>
                  <h1>{lostCount}</h1>
                </div>

                <div className="card">
                  <CheckCircle size={30} />
                  <h3>Claimed Items</h3>
                  <h1>{claimedCount}</h1>
                </div>

                <div className="card">
                  <Layers size={30} />
                  <h3>Total Categories</h3>
                  <h1>{totalCategories}</h1>
                </div>

              </div>

              {/* ALL ITEMS TABLE */}
              <h2>All Reported Items</h2>

              <div style={{
                overflowX: "auto",
                marginTop: "20px"
              }}>

                <table style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  background: "white",
                  minWidth: "850px"
                }}>

                  <thead>
                    <tr style={{
                      background: "#222",
                      color: "white"
                    }}>

                      <th style={{ padding: "14px" }}>Item Name</th>
                      <th style={{ padding: "14px" }}>Category</th>
                      <th style={{ padding: "14px" }}>Location</th>
                      <th style={{ padding: "14px" }}>Email</th>
                      <th style={{ padding: "14px" }}>Status</th>
                      <th style={{ padding: "14px" }}>Action</th>

                    </tr>
                  </thead>

                  <tbody>

                    {items.map(item => (

                      <tr key={item.$id}>

                        <td style={{ padding: "14px", borderBottom: "1px solid #ddd" }}>
                          {item.itemName}
                        </td>

                        <td style={{ padding: "14px", borderBottom: "1px solid #ddd" }}>
                          {item.category}
                        </td>

                        <td style={{ padding: "14px", borderBottom: "1px solid #ddd" }}>
                          {item.location}
                        </td>

                        <td style={{ padding: "14px", borderBottom: "1px solid #ddd" }}>
                          {item.email}
                        </td>

                        <td style={{
                          padding: "14px",
                          borderBottom: "1px solid #ddd",
                          color: item.status === "Claimed" ? "green" : "orange",
                          fontWeight: "bold"
                        }}>
                          {item.status}
                        </td>

                        <td style={{
                          padding: "14px",
                          borderBottom: "1px solid #ddd"
                        }}>

                          {item.status === "Lost" && (

                            <button
                              onClick={() => claimItem(item.$id)}
                              style={{
                                background: "green",
                                color: "white",
                                border: "none",
                                padding: "9px",
                                borderRadius: "6px",
                                cursor: "pointer",
                                marginBottom: "5px"
                              }}
                            >
                              Mark Claimed
                            </button>

                          )}

                          <button
                            onClick={() => deleteItem(item.$id, item.imageId)}
                            style={{
                              background: "#dc3545",
                              color: "white",
                              border: "none",
                              padding: "9px 13px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "5px"
                            }}
                          >
                            <Trash2 size={15} />
                            Delete
                          </button>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

                {items.length === 0 && (
                  <p>No reported items available.</p>
                )}

              </div>

              <button
                onClick={fetchItems}
                style={{ marginTop: "20px" }}
              >
                Refresh Dashboard
              </button>

            </>

          )}

        </main>
      )}

      {/* REPORT ITEM FORM */}
      {showForm && (

        <div className="overlay">

          <form onSubmit={addItem}>

            <h2>Report Lost Item</h2>

            <input
              placeholder="Item Name"
              required
              value={form.name}
              onChange={e =>
                setForm({
                  ...form,
                  name: e.target.value
                })
              }
            />

            <select
              value={form.category}
              onChange={e =>
                setForm({
                  ...form,
                  category: e.target.value
                })
              }
            >

              <option>Other</option>
              <option>Electronics</option>
              <option>Books</option>
              <option>Bottle</option>
              <option>Accessories</option>

            </select>

            <input
              placeholder="Location Found"
              required
              value={form.location}
              onChange={e =>
                setForm({
                  ...form,
                  location: e.target.value
                })
              }
            />

            <input
              type="email"
              placeholder="Contact Email"
              required
              value={form.email}
              onChange={e =>
                setForm({
                  ...form,
                  email: e.target.value
                })
              }
            />

            <textarea
              placeholder="Item Description (optional)"
              value={form.description}
              onChange={e =>
                setForm({
                  ...form,
                  description: e.target.value
                })
              }
            />

            <label style={{
              display: "block",
              margin: "12px 0"
            }}>

              <ImagePlus size={18} /> Upload Item Photo

              <input
                type="file"
                accept="image/*"
                onChange={e =>
                  setForm({
                    ...form,
                    image: e.target.files[0] || null
                  })
                }
              />

            </label>

            <button type="submit">
              Submit Item
            </button>

            <button
              type="button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

          </form>

        </div>

      )}

    </div>
  );
}

export default App;