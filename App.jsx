import React, { useEffect, useState, Fragment } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import Page from "./Page";
import AddOptions from "./AddOptions";
import AddElementPage from "./AddElementPage";

const backendUrl = "https://shop-website-backend-irx9.onrender.com";

function KeyedByUrl({ children }) {
  const location = useLocation();
  return <Fragment key={location.pathname + location.search}>{children}</Fragment>;
}

function App() {
  // =============================================================================
  // User
  // =============================================================================

  const [nameOfTheUser, setNameOfTheUser] = useState("The user is logged out");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    console.log("The value of isAdmin is: " + isAdmin);
  }, [isAdmin]);

  useEffect(() => {
    console.log(
      "The name of the user just changed, I am now in App.jsx: the name of the user is: " + nameOfTheUser,
    );
  }, [nameOfTheUser]);

  useEffect(() => {
    console.log("The nameOfTheUser becomes: " + nameOfTheUser);
  }, [nameOfTheUser]);

  useEffect(() => {
    if (email === "hasanatwi00@gmail.com") setAdmin(true);
    else setAdmin(false);
  }, [email]);

  // =============================================================================
  // Pages
  // =============================================================================

  const [pages, setPages] = useState([]);
  const [addButtonPressed, setAddButtonPressed] = useState(false);

  const getPages = async () => {
    try {
      const response = await fetch(`${backendUrl}/getPages`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const result = await response.json();
      if (response.ok) setPages(result.data);
      else console.log("Failed to get the pages: ", result.message);
    } catch (err) {
      console.error("catch error:", err);
    }
  };

  useEffect(() => {
    pages.map((page) => {
      console.log("name of the page:" + page.name);
    });
  }, [pages]);

  useEffect(() => {
    getPages();
  }, []);

  // =============================================================================
  // Global z-index (the height of the last moved component)
  // =============================================================================

  const [innerGlobalZIndex, setInnerGlobalZIndex] = useState(0);

  const getGlobalZIndex = async (e) => {
    console.log("*************************************************");
    console.log("The getGlobalZIndex started");
    try {
      const response = await fetch(`${backendUrl}/getGlobalZIndex`, {
        method: "GET",
        credentials: "include",
      });
      if (response.ok) {
        console.log("The response was ok");
        const data = await response.json();
        console.log("*********************************************************************");
        console.log("first rendering the page The globalZIndex is: " + data.globalZIndex);
        setInnerGlobalZIndex(Number(data.globalZIndex) || 0);
      } else {
        console.log("The response wasn't ok");
      }
    } catch (err) {
      console.log("There is an error: ", err);
    }
  };

  const setGlobalZIndex = async () => {
    console.log("The innerGlobalZIndex that I want to put in the DB is: " + innerGlobalZIndex);
    try {
      const response = await fetch(`${backendUrl}/updateGlobalZIndex`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newZIndex: innerGlobalZIndex }),
      });
    } catch (err) {
      console.log("There is an error: ", err);
    }
  };

  useEffect(() => {
    console.log("The value of the innerGlobalZIndex is: " + innerGlobalZIndex);
    if (innerGlobalZIndex !== 0) setGlobalZIndex();
  }, [innerGlobalZIndex]);

  useEffect(() => {
    getGlobalZIndex();
  }, []);

  // =============================================================================
  // Routes
  // =============================================================================

  return (
    <Router>
      <div>
        <Routes>
          {pages.map((page) => (
            <Route
              key={page.page_id}
              path={page.page_id === 1 ? "/" : `/${page.name}`}
              element={
                <KeyedByUrl>
                  <Page
                    page_id={page.page_id}
                    name={page.name}
                    innerGlobalZIndex={innerGlobalZIndex}
                    setInnerGlobalZIndex={setInnerGlobalZIndex}
                    setNameOfTheUser={setNameOfTheUser}
                    nameOfTheUser={nameOfTheUser}
                    refreshPages={getPages}
                    setIsAdmin={setIsAdmin}
                    isAdmin={isAdmin}
                    setEmail={setEmail}
                    email={email}
                    setPassword={setPassword}
                    password={password}
                    pages={pages}
                  />
                </KeyedByUrl>
              }
            />
          ))}
          <Route
            path="/header"
            element={
              <Page
                page_id={2}
                name="header"
                innerGlobalZIndex={innerGlobalZIndex}
                setInnerGlobalZIndex={setInnerGlobalZIndex}
                refreshPages={getPages}
                nameOfTheUser={nameOfTheUser}
                setNameOfTheUser={setNameOfTheUser}
                setIsAdmin={setIsAdmin}
                isAdmin={isAdmin}
              />
            } //here I am sending the value of nameOfTheUser but it's not printing in the Page when page_id=2
          />
          <Route
            path="/Item"
            element={
              <KeyedByUrl>
                <Page
                  page_id={10}
                  name="Item"
                  innerGlobalZIndex={innerGlobalZIndex}
                  setInnerGlobalZIndex={setInnerGlobalZIndex}
                  nameOfTheUser={nameOfTheUser}
                  setNameOfTheUser={setNameOfTheUser}
                  refreshPages={getPages}
                  setIsAdmin={setIsAdmin}
                  isAdmin={isAdmin}
                />
              </KeyedByUrl>
            }
          />
          <Route
            path="/addOptions"
            element={
              <AddOptions addButtonPressed={addButtonPressed} setAddButtonPressed={setAddButtonPressed} />
            }
          />
          <Route
            path="/addElementPage"
            element={
              <KeyedByUrl>
                <AddElementPage />
              </KeyedByUrl>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}
export default App;
