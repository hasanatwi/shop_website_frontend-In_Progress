import { Plus, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import React, { useRef, useState, useEffect } from "react";
import AddOptions from "./AddOptions";
import AddElementPage from "./AddElementPage";
import Component from "./Component";
import ImageCarousel from "./ImageCarousel";
import { showEmailError } from "./showEmailError.js";
import { showPasswordError } from "./showPasswordError.js";

const backendUrl = "https://shop-website-backend-irx9.onrender.com";

export default function Page({
  page_id,
  name,
  innerGlobalZIndex,
  setInnerGlobalZIndex,
  setNameOfTheUser,
  nameOfTheUser,
  isAdmin,
  setIsAdmin,
  refreshPages,
  setEmail,
  email,
  setPassword,
  password,
  pages,
}) {
  // =============================================================================
  // General
  // =============================================================================

  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const itemComponentID = params.get("component_id");
  const containerRef = useRef(null);
  const [divHeight, setDivHeight] = useState(0);
  const [divWidth, setDivWidth] = useState(0);
  const [editClicked, setEditClicked] = useState(false);
  console.log("The itemComponentID is: " + itemComponentID);

  useEffect(() => {
    if (containerRef.current) {
      setDivHeight(containerRef.current.offsetHeight);
      setDivWidth(containerRef.current.offsetWidth);
    }
  }, []);

  // =============================================================================
  // Sign up
  // Flow: check the fields -> confirm the email -> create the account
  // =============================================================================

  const [signUpUsername, setSignUpUsername] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpPassword2, setSignUpPassword2] = useState("");
  const [doTheSignUp, setDoTheSignUp] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");
  const [isPasswordsSame, setIsPasswordsSame] = useState(true);

  // The result of the sign up, shown inside the page because browsers can block alerts
  const [signUpResult, setSignUpResult] = useState(null); // {success, text}

  // Checks the fields before the confirmation email is sent
  const isSignUpFormValid = () => {
    console.log("The signUpUsername is: " + signUpUsername);
    console.log("The signUpEmail is: " + signUpEmail);
    if (!signUpUsername.trim() || !signUpEmail.trim() || !signUpPassword) {
      alert("Please fill in all the fields");
      return false;
    }
    if (signUpUsername.trim().length > 30) {
      // the limit in the database
      alert("The name can't be longer than 30 characters");
      return false;
    }
    if (
      !showEmailError(signUpEmail, setEmailErrorMessage, setSignUpEmail) ||
      !showPasswordError(signUpPassword, setSignUpPassword, setPasswordErrorMessage)
    ) {
      return false;
    }
    if (signUpPassword !== signUpPassword2) {
      setIsPasswordsSame(false);
      alert("The confirm password is different from the new password");
      return false;
    }
    setIsPasswordsSame(true);
    return true;
  };

  // Returns {token} if the user pressed Yes in the email, otherwise {message} with the reason
  const confirmEmailWithUser = async (email) => {
    console.log("The confirmEmailWithUser function was entered");
    try {
      // 1. Ask the backend to send the email
      const res = await fetch(`${backendUrl}/requestEmailConfirmation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email }),
      });
      const { token, message } = await res.json();
      if (!res.ok) {
        return { message: message || "Failed to send the confirmation email" };
      }
      alert("The confirmation email was sent. Open it and press Yes, and keep this page open");

      // 2. Poll every 3 seconds, for up to 10 minutes
      const deadline = Date.now() + 10 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 3000));

        const check = await fetch(`${backendUrl}/checkEmailConfirmation/${token}`, {
          credentials: "include",
        });
        const { status } = await check.json();
        if (status === "confirmed") return { token };
        if (status === "declined")
          return { message: "You pressed No in the email, so the account was not created." };
        // The backend also answers "expired" when it was restarted and lost the confirmation
        if (!check.ok || status === "expired")
          return {
            message: "The confirmation is no longer valid. Please press Sign Up again to get a new email.",
          };
        // "pending" -> keep waiting
      }
      return { message: "The email was not confirmed within 10 minutes. Please press Sign Up again." }; // timed out
    } catch (err) {
      console.log("confirmEmailWithUser failed:", err);
      return { message: "Could not reach the server" };
    }
  };

  // confirmationToken proves to the backend that the user pressed Yes in the email
  const handleSignUp = async (confirmationToken) => {
    console.log("The handleSignUp was entered");
    try {
      const response = await fetch(`${backendUrl}/signUp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // needed so the session cookie from req.login is saved
        body: JSON.stringify({
          username: signUpEmail.trim(),
          password: signUpPassword,
          nameOfTheUser: signUpUsername.trim(),
          confirmationToken: confirmationToken,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setNameOfTheUser(data.user.nameoftheuser);
        console.log("Sign up successful", data.user);
        setSignUpResult({ success: true, text: "Your account was created and you are now signed in." });
      } else {
        setSignUpResult({ success: false, text: data.message });
      }
    } catch (err) {
      console.log("An error has occurred: ", err);
      setSignUpResult({ success: false, text: "Could not reach the server" });
    }
  };

  useEffect(() => {
    if (!doTheSignUp) return;

    let cancelled = false;

    const run = async () => {
      if (!isSignUpFormValid()) {
        setDoTheSignUp(false);
        return;
      }
      const { token, message } = await confirmEmailWithUser(signUpEmail.trim());

      if (cancelled) return; // component unmounted while waiting

      if (token) {
        console.log("Now we want to run handleSignUp()");
        await handleSignUp(token);
      } else {
        console.log("Email was not confirmed");
        setSignUpResult({ success: false, text: message });
      }

      setDoTheSignUp(false); // reset in both cases so the user can try again
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [doTheSignUp]);

  useEffect(() => {
    console.log("The emailErrorMessage becomes: " + emailErrorMessage);
  }, [emailErrorMessage]);

  useEffect(() => {
    console.log("The passwordErrorMessage becomes: " + passwordErrorMessage);
  }, [passwordErrorMessage]);

  // =============================================================================
  // Sign in
  // =============================================================================

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [doTheSignIn, setDoTheSignIn] = useState(false);
  {
    /*is there something wrong in this handleSignIn that is implemented afterwards?*/
  }

  const handleSignIn = async () => {
    console.log("The const handleSignIn was entered");
    console.log("The signInEmail is: ");
    console.log(signInEmail);
    try {
      console.log("This part is being entered inside the handleSignIn5");
      const response = await fetch(`${backendUrl}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ signInEmail, signInPassword }),
      });
      const data = await response.json();
      if (response.ok) {
        setEmail(signInEmail);
        console.log("The sign in was successful");
        console.log("The name of the user becomes: ");
        console.log(data.user.nameoftheuser);
        setNameOfTheUser(data.user.nameoftheuser);
        setPassword(signInPassword);
        if (data.user.isadmin) setIsAdmin(true);
        navigate(-1);
      } else {
        console.log("concerning the sign in: The response was not ok:", data.message);
        alert("The sign in failed");
      }
    } catch (err) {
      console.log("An error has occured: ", err);
    }
  };

  useEffect(() => {
    if (doTheSignIn) {
      handleSignIn();
      setDoTheSignIn(false);
    }
  }, [doTheSignIn]);

  useEffect(() => {
    console.log("The value of signInEmail is: ");
    console.log(signInEmail);
  }, [signInEmail]);

  // =============================================================================
  // Log out
  // =============================================================================

  const [doTheLogout, setDoTheLogout] = useState(false);

  const handleLogout = async () => {
    console.log("The const handleLogout was entered");
    try {
      const response = await fetch(`${backendUrl}/logout`, {
        method: "GET",
        credentials: "include", // required so the browser sends and clears the session cookie
      });
      const data = await response.json();
      if (response.ok) {
        if (isAdmin) setIsAdmin(false);
        console.log("The logout was successful");
        console.log("The page_id equals: " + page_id);
        setNameOfTheUser("The user is logged out"); // clear the user from state
        alert("The Logout was successful");
      } else {
        console.log("concerning the logout: The response was not ok:", data.message);
        alert("The logout failed");
      }
    } catch (err) {
      console.log("An error has occured: ", err);
    }
  };

  useEffect(() => {
    if (doTheLogout) {
      console.log("The if(doTheLogout) was entered because the doTheLogout is true");
      handleLogout();
      setDoTheLogout(false);
    }
  }, [doTheLogout]);

  useEffect(() => {
    console.log("when rendering the page the nameOfTheUser is: ");
    console.log(nameOfTheUser);
  }, []);

  // =============================================================================
  // Forgot password
  // =============================================================================

  const [emailForForgotPassword, setEmailForForgotPassword] = useState("");
  const [provideNewPassword, setProvideNewPassword] = useState(false);

  const sendNewPassword = async () => {
    console.log("the sendNewPassword function was entered");
    if (!emailForForgotPassword.trim()) {
      alert("Please enter your email");
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/forgotPassword`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailForForgotPassword.trim() }),
      });

      const data = await response.json();
      alert(data.message);
    } catch (err) {
      console.log("An error has occurred: ", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    if (provideNewPassword) {
      console.log("Yes the provideNewPassword is true");
      sendNewPassword();
      setProvideNewPassword(false);
    }
  }, [provideNewPassword]);

  // =============================================================================
  // Change credentials
  // =============================================================================

  const [oldPassword, setOldPassword] = useState(true);
  const [doChangeCredentials, setDoChangeCredentials] = useState(false);

  const handleChangeCredentials = async () => {
    console.log("The handleSignUp was entered");
    console.log("The new Username is: " + signUpUsername);
    console.log("The new Email is: " + signUpEmail);
    console.log("The old password is: " + oldPassword);
    console.log("The new Password is: " + signUpPassword);
    console.log("The new Password2 is: " + signUpPassword2);
    if (!signUpEmail.trim()) {
      alert("Please enter the email");
      return;
    }
    if (!signUpUsername.trim() && !signUpPassword) {
      alert("Please enter at least either the user name or the password in order to change credentials");
      return;
    }
    if (signUpEmail !== email) {
      alert("This email is not correct");
      return;
    }
    if (oldPassword !== password) {
      console.log("The value of oldPassword is: " + signUpPassword);
      console.log("The value of password is: " + password);
      alert("This password is not correct");
      return;
    }
    //is there a way to compare old password with the password of the logged in password?
    if (signUpPassword !== "") {
      if (!showPasswordError(signUpPassword, setSignUpPassword, setPasswordErrorMessage)) {
        return;
      }
      if (signUpPassword !== signUpPassword2) {
        console.log("We are checking if the passwords are identical or not");
        console.log("The value of signUpPassword is: " + signUpPassword);
        console.log("The value of signUpPassword2 is: " + signUpPassword2);
        alert("The confirm password is not identical to the new password");
        return;
      }
    }
    try {
      const response = await fetch(`${backendUrl}/changeCredentials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // needed so the session cookie from req.login is saved
        body: JSON.stringify({
          username: signUpEmail.trim(),
          password: signUpPassword,
          nameOfTheUser: signUpUsername.trim(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        console.log(
          "The value of the password we want to set when changing credentials is: " + signUpPassword,
        );
        setNameOfTheUser(data.user.nameoftheuser);
        if (signUpPassword !== "") setPassword(signUpPassword);
        console.log("Change Credentials is successful", data.user);
        alert("The credentials were changed successfully");
        navigate(-1);
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.log("An error has occurred: ", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    if (doChangeCredentials) {
      handleChangeCredentials();
      setDoChangeCredentials(false);
    }
  }, [doChangeCredentials]);

  // =============================================================================
  // Users and admins
  // =============================================================================

  const [users, setUsers] = useState([]);
  const [showTheUsersText, setShowTheUsersText] = useState("List the users");
  const [isDisplayUsers, setIsDisplayUsers] = useState(false);

  async function getUsers() {
    console.log("getUsers() function was entered");
    try {
      const response = await fetch(`${backendUrl}/getUsers`, {
        method: "GET",
        credentials: "include", // required so the session cookie is sent
      });

      if (!response.ok) {
        console.log("Could not fetch the users, status:", response.status);
        return null;
      }

      const data = await response.json();
      console.log("The users were fetched successfully");
      return data.users; // [{ nameOfTheUser, email }, ...]
    } catch (err) {
      console.log("Error fetching the users:", err);
      return null;
    }
  }

  const makeAdmin = async (userEmail) => {
    if (!window.confirm(`Make ${userEmail} an admin?`)) return;

    try {
      const response = await fetch(`${backendUrl}/makeAdmin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // sends the session cookie so the server knows who is asking
        body: JSON.stringify({ email: userEmail }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error making the user an admin:", data.message);
        alert(data.message || "Failed to make the user an admin");
        return;
      }

      // Update the local list so the button is replaced by "This user is an admin"
      setUsers((prev) => prev.map((u) => (u.email === userEmail ? { ...u, isadmin: true } : u)));
      console.log("The user was made an admin successfully");
      alert("The user is now an admin");
    } catch (err) {
      console.log("There was an error making the user an admin:", err);
      alert("Could not reach the server");
    }
  };

  const stepDownAsAnAdmin = async () => {
    if (!window.confirm("Are you sure you want to step down as an admin?")) return;

    try {
      const response = await fetch(`${backendUrl}/stepDownAsAdmin`, {
        method: "POST",
        credentials: "include", // sends the session cookie so the server knows who is asking
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error stepping down as an admin:", data.message);
        alert(data.message || "Failed to step down as an admin");
        return;
      }

      setIsAdmin(false);
      console.log("Stepped down as an admin successfully");
      alert("You are no longer an admin");
    } catch (err) {
      console.log("There was an error stepping down as an admin:", err);
      alert("Could not reach the server");
    }
  };

  const deleteAccount = async (userEmail, userName) => {
    if (
      !window.confirm(
        `Delete the account of ${userName} (${userEmail})? Their cart will be deleted too. This cannot be undone.`,
      )
    )
      return;

    try {
      const response = await fetch(`${backendUrl}/deleteAccount`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: userEmail }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to delete the account");
        return;
      }

      // Remove the row from the table
      setUsers((prev) => prev.filter((u) => u.email !== userEmail));
      alert("The account was deleted successfully");
    } catch (err) {
      console.log("There was an error deleting the account:", err);
      alert("Could not reach the server");
    }
  };

  // =============================================================================
  // Pages
  // =============================================================================

  const [pagesList, setPagesList] = useState([]);
  const [newPageName, setNewPageName] = useState("");
  const [showThePagesText, setShowThePagesText] = useState("Display the names of the pages");
  const [isDisplayPages, setIsDisplayPages] = useState(false);

  const handleAddPage = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${backendUrl}/addPage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPageName: newPageName }),
      });
      if (response.ok) {
        console.log("New page named: " + newPageName + " was added to the database");
        alert("A new page was created");
        refreshPages?.(); // so that the route of the new page exists right away
      }
    } catch (err) {
      console.log("An error has appeared: " + err);
    }
  };

  const handleDeletePage = async (pageName) => {
    if (!window.confirm(`Delete the page "${pageName}"? All the inside components will be deleted as well`))
      return;

    try {
      const response = await fetch(`${backendUrl}/deletePage`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: pageName }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the page:", data.message);
        alert(data.message || "Failed to delete the page");
        return;
      }

      // remove the page from the table
      setPagesList((prev) => prev.filter((p) => p.name !== pageName));
      console.log("The page was deleted successfully");
      alert("The page was deleted successfully");
    } catch (err) {
      console.log("There was an error deleting the page:", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    setPagesList(pages || []);
  }, [pages]);

  useEffect(() => {
    console.log("The newPageName became: " + newPageName);
  }, [newPageName]);

  // =============================================================================
  // Page background
  // =============================================================================

  const [backgroundColor, setBackgroundColor] = useState("");
  const [backgroundIsImage, setBackgroundIsImage] = useState(true);
  const [backgroundImage, setBackgroundImage] = useState("");
  const [appliedBackgroundImage, setAppliedBackgroundImage] = useState("");
  const [imageFile, setImageFile] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const cameraInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleCameraClick = () => {
    cameraInputRef.current.click();
  };

  const handleImageChange = (event) => {
    const file = event.target.files[0];

    if (file) {
      const imageURL = URL.createObjectURL(file);
      console.log("before showing the preview, The imageURL is: ");
      console.log(imageURL);
      setImagePreview(imageURL); //here it's setting the image preview directly on the spot
      setBackgroundImage(imageURL);
      setImageFile(file);
    }
  };

  const handleBackgroundImage = async (e) => {
    try {
      setAppliedBackgroundImage(backgroundImage);
      const formData = new FormData();
      formData.append("backgroundImage", imageFile);
      formData.append("backgroundColor", "");
      formData.append("backgroundIsImage", true);
      formData.append("page_id", page_id);
      const response = await fetch(`${backendUrl}/updateBackgroundImage`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
    } catch (err) {
      console.log("There is an error: ", err);
    }
  };

  const handleChangeColor = async (color) => {
    try {
      console.log("The new color is: " + color);
      const response = await fetch(`${backendUrl}/updateBackground`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          backgroundColor: color,
          backgroundImage: "",
          backgroundIsImage: false,
          page_id: page_id,
        }),
      });
      if (response.ok) {
        console.log("The response was ok");
      } else {
        console.log("The response wasn't ok");
      }
    } catch (err) {
      console.log("There was an error: ", err);
    }
  };

  useEffect(() => {
    console.log("The backgroundColor became: " + backgroundColor);
  }, [backgroundColor]);

  useEffect(() => {
    console.log("The page_id is: " + page_id);
    console.log("The useEffect that's supposed to run when the page renders was entered");
    const getBackground = async () => {
      try {
        console.log("The get background was entered");
        const response = await fetch(`${backendUrl}/getBackground?page_id=${page_id}`, {
          method: "GET",
          credentials: "include",
        });
        const data = await response.json();
        if (response.ok) {
          if (!data.background[0].backgroundIsImage) {
            console.log("The gotten background color is: " + data.background[0].backgroundColor);
            setBackgroundColor(data.background[0].backgroundColor);
          } else {
            setAppliedBackgroundImage(data.background[0].backgroundImage);
          }
        } else {
          console.log("The background wasn't retrieved successfully");
        }
      } catch (err) {
        console.log("There is an error: ", err);
      }
    };
    getBackground();
  }, []);

  // =============================================================================
  // Components displayed in the page
  // =============================================================================

  const [components, setComponents] = useState([]);
  const [addButtonPressed, setAddButtonPressed] = useState(false);
  const [createComponentPage, setCreateComponentPage] = useState(false);
  const [type, setType] = useState("button");
  const [createPressed, setCreatePressed] = useState(false);
  const [isCreateComponent, setIsCreateComponent] = useState(false);
  const [isDeleteComponent, setIsDeleteComponent] = useState(false);
  console.log("The value of addButtonPressed is: " + addButtonPressed);

  const getComponents = async () => {
    try {
      const response = await fetch(`${backendUrl}/getComponents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ page_id: page_id }),
      });
      if (!response.ok) {
        console.log("The components were not retrieved from the database");
        return;
      }
      console.log("The components were retrieved from the database successfully");
      const data = await response.json();
      const components = data.components;
      setComponents(components);
    } catch (err) {
      console.error("There was an error retrieving the data from the database");
    }
  };

  useEffect(() => {
    if (isCreateComponent) {
      getComponents();
    }
    setIsCreateComponent(false);
  }, [isCreateComponent]);

  useEffect(() => {
    if (isDeleteComponent) {
      getComponents();
    }
    setIsDeleteComponent(false);
  }, [isDeleteComponent]);

  useEffect(() => {
    getComponents();
  }, []);

  // =============================================================================
  // Item types
  // =============================================================================

  const [itemType, setItemType] = useState("");
  const [arrayItemTypes, setArrayItemTypes] = useState([]);
  const [typeWeAreDealingWith, setTypeWeAreDealingWith] = useState("");
  const [showTheItemTypesText, setShowTheItemTypesText] = useState("Display the names of the types");
  const [isDisplayTypes, setIsDisplayTypes] = useState(false);

  const handleItemType = async (e) => {
    console.log("The value of itemType is: " + itemType);
    e.preventDefault();
    console.log("handleItemType was entered");
    try {
      const response = await fetch(`${backendUrl}/addItemType`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemType: itemType }),
      });
      const data = await response.json();
      if (response.ok) {
        console.log("In handleItemType: The response was ok");
        alert("A new item type was added");
        setItemType("");
        setArrayItemTypes((prev) => [...prev, itemType]);
      } else {
        if (data.message.includes("already exists")) alert("This type already exists, enter another type");
        setItemType("");
      }
    } catch (err) {
      console.log("An error has occured: " + err);
    }
  };

  const handleDeleteItemType = async (itemTypeName) => {
    if (
      !window.confirm(
        `Delete the item type "${itemTypeName}"? All the items that have this item type will be deleted as well`,
      )
    )
      return;

    try {
      const response = await fetch(`${backendUrl}/deleteItemType`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: itemTypeName }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the page:", data.message);
        alert(data.message || "Failed to delete the item type");
        return;
      }

      // remove the item type from the table
      setArrayItemTypes((prev) => prev.filter((p) => p !== itemTypeName));
      console.log("The item type was deleted successfully");
      alert("The item type was deleted successfully");
    } catch (err) {
      console.log("There was an error deleting the item type:", err);
      alert("Could not reach the server");
    }
  };

  const setTypeID = async (typeName) => {
    try {
      const response = await fetch(`${backendUrl}/setTypeID`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          typeName: typeName,
          itemComponentID: `${itemComponentID}`, // if componentId is undefined → becomes "undefined"
        }),
      });
    } catch (err) {
      console.log("There was an error");
    }
  };

  const updateTypeWeAreDealingWith = async (itemComponentID) => {
    try {
      const response = await fetch(`${backendUrl}/updateTypeWeAreDealingWith`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemComponentID }),
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      console.log("Resolved type:", data.itemTypeName);
      setTypeWeAreDealingWith(data.itemTypeName);
      return data.itemTypeName; // or setState(...) here if this feeds a React state
    } catch (err) {
      console.log("There was an error", err);
    }
  };

  useEffect(() => {
    console.log("The arrayItemTypes array becomes: ");
    console.log(arrayItemTypes);
  }, [arrayItemTypes]);

  useEffect(() => {
    console.log("I am trying to get the item types");
    if (page_id === 1) {
      console.log("This very particular body was entered");
      const getItemTypes = async (e) => {
        try {
          const response = await fetch(`${backendUrl}/getItemTypes`, {
            method: "GET",
            credentials: "include",
          });
          const data = await response.json();
          if (response.ok) {
            console.log("The array type names response was ok");
            setArrayItemTypes(data.itemTypeNames.map((item) => item.itemTypeName));
          } else {
            console.log("The response was not ok when trying to get the item types");
          }
        } catch (err) {
          console.log("There was an error getting the item types: ", err);
        }
      };
      getItemTypes();
    }
  }, []);

  useEffect(() => {
    console.log("The arrayItemTypes is: ");
    console.log(arrayItemTypes);
  }, []);

  // =============================================================================
  // Item page: loading the item, and its name
  // =============================================================================

  const [itemName, setItemName] = useState("");
  const [productName, setProductName] = useState("");

  const getItemName = async (itemComponentID) => {
    console.log("the getItemName was entered");
    try {
      const response = await fetch(`${backendUrl}/getItemName?component_id=${itemComponentID}`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Failed to get the item name:", data.message);
        return;
      }

      console.log("The fetched item name is: " + data.name);
      setItemName(data.name);
    } catch (err) {
      console.log("There was an error getting the item name:", err);
    }
  };

  const handleSetItemName = async () => {
    const trimmedName = productName.trim();

    if (!trimmedName) {
      alert("Please enter a name for the item");
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/setItemName`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID,
          name: trimmedName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error setting the item name:", data.message);
        alert("Failed to set the item name");
        return;
      }

      // Only update the displayed title after the database accepted it
      setItemName(trimmedName);
      console.log("The item name was set successfully");
      alert("The item name was set successfully");
    } catch (err) {
      console.log("There was an error setting the item name:", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    if (page_id === 10 && itemComponentID) {
      getPrices(itemComponentID);
      getQuantities(itemComponentID);
      getItemName(itemComponentID);
    }
  }, [page_id, itemComponentID]);

  useEffect(() => {
    if (page_id !== 10 || !itemComponentID) return; // only the Item page displays an item
    updateTypeWeAreDealingWith(itemComponentID);
    getProperties(itemComponentID);
    getItemImages(itemComponentID);
    getPrices(itemComponentID);
  }, []);

  // =============================================================================
  // Item properties
  // =============================================================================

  const [properties, setProperties] = useState([]);
  const [propertyName, setPropertyName] = useState("");
  const [propertyType, setPropertyType] = useState("text");
  const [unitOfMeasurement, setUnitOfMeasurement] = useState("");
  const [isProperty, setIsProperty] = useState(false);
  const [backgroundColorAddPropertyButton, setBackgroundColorAddPropertyButton] = useState("white");

  const getProperties = async (itemComponentID) => {
    try {
      const response = await fetch(`${backendUrl}/getProperties?component_id=${itemComponentID}`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        const data = await response.json();
        console.log("Failed to get properties:", data.message);
        return;
      }

      const data = await response.json();

      console.log("The properties are:");
      console.log(data.properties);
      setProperties(data.properties || []);

      return data.properties;
    } catch (err) {
      console.log("There was an error getting the properties:", err);
    }
  };

  const fetchAndSetProperties = async (typeWeAreDealingWith, itemComponentID) => {
    console.log("We are starting the fetchAndSetProperties: ");
    try {
      const response = await fetch(
        `${backendUrl}/setProperties/${encodeURIComponent(typeWeAreDealingWith)}/${itemComponentID}`,
        {
          method: "GET",
          credentials: "include",
        },
      );

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = await response.json();
      setProperties(data.properties || []);
    } catch (err) {
      console.error("Error fetching properties:", err);
    }
  };

  const handleAddProperty = async (e) => {
    console.log("The type we are dealing with: " + typeWeAreDealingWith);
    e.preventDefault();
    try {
      const response = await fetch(`${backendUrl}/addProperty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          propertyName: propertyName,
          propertyType: propertyType,
          typeWeAreDealingWith: typeWeAreDealingWith,
          unitOfMeasurement: unitOfMeasurement,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        console.log("The process in the server went successfully");
        setProperties((prev) => [...prev, data.newProperty]);
        alert("The property was added successfully");
        setPropertyName("");
        setUnitOfMeasurement("");
      } else {
        console.log("The data.message is: ");
        console.log(data.message);
        console.log("The process in the server didn't go successfully");
        if (data.message.includes("already exists")) alert("The property already exists, add a new property");
        else alert("The property wasn't added, an error occured");
        setPropertyName("");
        setUnitOfMeasurement("");
      }
    } catch (err) {
      console.log("An error occured: " + err);
    }
  };

  const handleDeleteProperty = async (propertyName, itemComponentID) => {
    try {
      const response = await fetch(`${backendUrl}/deleteProperty`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID,
          propertyName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the property:", data.message);
        return;
      }

      console.log("Property deleted successfully:", data.properties);
      // data.properties is the itemType-level list, which doesn't have this item's options,
      // so only remove the deleted property from the item's own list
      setProperties((prev) =>
        prev.filter((prop) => prop.property.toLowerCase() !== propertyName.toLowerCase()),
      );
    } catch (err) {
      console.log("Error deleting property:", err);
    }
  };

  useEffect(() => {
    console.log("the properties of the item becomes: ");
    console.log(properties);
  }, [properties]);

  // =============================================================================
  // Options of the properties
  // =============================================================================

  const [options, setOptions] = useState([]);
  const [optionsToBeDeleted, setOptionsToBeDeleted] = useState([]);
  const [isOption, setIsOption] = useState(false);
  const [backgroundColorAddOptionButton, setBackgroundColorAddOptionButton] = useState("white");

  const handleOptionChange = (index, value) => {
    setOptions((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const addOptionLocally = (propertyName, newOption) => {
    setProperties((prev) =>
      prev.map((property) =>
        property.property === propertyName
          ? { ...property, options: [...property.options, newOption] }
          : property,
      ),
    );
  };

  const addOptionToProperty = async (itemComponentID, propertyName, newOption, index) => {
    console.log("The addOptionToProperty was entered");

    try {
      const response = await fetch(`${backendUrl}/addOption`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemComponentID, propertyName, newOption, index }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error adding the option: " + data.message);
        handleOptionChange(index, "");
        if (data.message.includes("already exists")) alert("The option already exists in the property");
        else alert("There was an error adding the option");
        return;
      }
      addOptionLocally(propertyName, newOption);

      handleOptionChange(index, "");
      console.log("The option was added successfully");
      console.log(data.properties);
      alert("The option was added successfully");
    } catch (err) {
      console.log("An error has occurred while adding the option: ", err);
    }
  };

  const handleOptionToDeleteChange = (index, newValue) => {
    setOptionsToBeDeleted((prev) => {
      const updated = [...prev];
      updated[index] = newValue;
      return updated;
    });
  };

  const handleDeleteOption = async (index, propertyName) => {
    const optToDelete = optionsToBeDeleted[index];
    if (!optToDelete) return;

    try {
      const response = await fetch(`${backendUrl}/deleteOption`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID, // from your component's props/state
          propertyName,
          opt: optToDelete,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the option:", data.message);
        alert("Failed to delete the option");
        return;
      } else {
        alert("The option was deleted successfully");
      }
      console.log("Option deleted successfully:", data.properties);
      setProperties(data.properties); // refresh local state with the backend's returned properties
    } catch (err) {
      console.log("Error deleting option:", err);
    }
  };

  useEffect(() => {
    if (properties && properties.length > 0) {
      setOptionsToBeDeleted(
        properties.map((property) =>
          property.options && property.options.length > 0 ? property.options[0] : "",
        ),
      );
    }
  }, [properties]);

  useEffect(() => {
    setOptions((prev) => properties.map((_, index) => prev[index] ?? ""));
  }, [properties]);

  // =============================================================================
  // Options selected by the user
  // =============================================================================

  const [selectedOptions, setSelectedOptions] = useState([]);
  const [selected, setSelected] = useState([]);

  const handleSelectChange = (index, value) => {
    setSelectedOptions((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  // The option chosen for each property, e.g. {Color: "Black", Weight: "25"}
  const getChosenOptions = () =>
    Object.fromEntries(
      properties.map((property, index) => [property.property, selectedOptions[index] ?? ""]),
    );

  useEffect(() => {
    setSelectedOptions((prev) => properties.map((_, index) => prev[index] ?? ""));
  }, [properties]);

  useEffect(() => {
    console.log("I am in page.jsx, The value of selected is: ");
    console.log(selected);
  }, []);

  useEffect(() => {
    console.log("I am in page.jsx, The value of selected is: ");
    console.log(selected);
  }, [selected]);

  // =============================================================================
  // Item images
  // =============================================================================

  const [images, setImages] = useState([]);
  const [itemImagePreview, setItemImagePreview] = useState(null);
  const [itemImageFile, setItemImageFile] = useState(null);
  const [smallProperty, setSmallProperty] = useState("");
  const [correspondingOption, setCorrespondingOption] = useState("");
  const itemImageInputRef = useRef(null);
  const itemCameraInputRef = useRef(null);

  const getItemImages = async (itemComponentID) => {
    try {
      const response = await fetch(`${backendUrl}/getItemImages?component_id=${itemComponentID}`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Failed to get images:", data.message);
        return;
      }

      console.log("The fetched images are:");
      console.log(data.images);
      setImages(data.images);
    } catch (err) {
      console.log("There was an error getting the images:", err);
    }
  };

  const handleItemImageUploadClick = () => {
    itemImageInputRef.current.click();
  };

  const handleItemImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      const imageURL = URL.createObjectURL(file);
      setItemImagePreview(imageURL);
      setItemImageFile(file);
    }
  };

  const handleAddItemImageToList = async () => {
    if (!itemImageFile) {
      alert("Please select an image first");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("image", itemImageFile);
      formData.append("itemComponentID", itemComponentID);

      const response = await fetch(`${backendUrl}/addItemImage`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error uploading image:", data.message);
        alert("Failed to upload the image");
        return;
      } else {
        console.log("The image was stored in the storage");
      }

      setItemImagePreview(null);
      setItemImageFile(null);
      setSmallProperty("");
      setCorrespondingOption("");
      setImages(data.images);
      if (itemImageInputRef.current) itemImageInputRef.current.value = "";

      alert("The image was uploaded successfully");
    } catch (err) {
      console.log("There was an error uploading the image:", err);
      alert("There was an error uploading the image");
    }
  };

  // =============================================================================
  // Prices
  // =============================================================================

  const [price, setPrice] = useState(0);
  const [prices, setPrices] = useState([]);

  const getPrices = async (itemComponentID) => {
    try {
      const response = await fetch(`${backendUrl}/getPrices?component_id=${itemComponentID}`, {
        method: "GET",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) {
        console.log("Failed to get the prices:", data.message);
        return;
      }
      setPrices(data.prices);
    } catch (err) {
      console.log("There was an error getting the prices:", err);
    }
  };

  // A price applies when all of its options are selected. If several apply, the one with
  // the most options wins, then the newest one. A price without options is the default price.
  const getCurrentPrice = () => {
    const norm = (v) =>
      String(v ?? "")
        .trim()
        .toLowerCase();
    const chosen = Object.fromEntries(
      Object.entries(getChosenOptions()).map(([prop, option]) => [norm(prop), norm(option)]),
    );
    const conditions = (p) => Object.entries(p.selected || {}).filter(([, option]) => norm(option) !== "");
    const matching = prices
      .filter((p) => conditions(p).every(([prop, option]) => chosen[norm(prop)] === norm(option)))
      .sort((a, b) => conditions(b).length - conditions(a).length || b.price_id - a.price_id);
    return matching[0]?.price_value;
  };

  const handleAddPrice = async () => {
    if (price === "" || !(Number(price) >= 0)) {
      alert("Please enter a valid price");
      return;
    }
    try {
      const response = await fetch(`${backendUrl}/setPrice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemComponentID, selected: getChosenOptions(), price }),
      });
      const data = await response.json();
      if (!response.ok) {
        console.log("Error saving the price:", data.message);
        alert("Failed to save the price");
        return;
      }
      await getPrices(itemComponentID);
      alert("The price was saved successfully");
    } catch (err) {
      console.log("There was an error saving the price:", err);
      alert("There was an error saving the price");
    }
  };

  useEffect(() => {
    console.log("I am in page.jsx, The value of price is: ");
    console.log(price);
  }, [price]);

  // =============================================================================
  // Quantities
  // =============================================================================

  const [quantity, setQuantity] = useState(0);
  const [quantities, setQuantities] = useState([]);

  const currentQuantity = quantities.find((q) => {
    console.log("This very very important function was entered");
    console.log("q.selected:", q.selected);
    return JSON.stringify(q.selected) === JSON.stringify(selected);
  })?.quantity_value;

  const getQuantities = async (itemComponentID) => {
    console.log("The getQuantities const function was entered");
    try {
      const response = await fetch(`${backendUrl}/getQuantities?component_id=${itemComponentID}`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Failed to get quantities:", data.message);
        return;
      }

      console.log("The fetched quantities are:");
      console.log(data.quantities);
      setQuantities(data.quantities);
    } catch (err) {
      console.log("There was an error getting the prices:", err);
    }
  };

  const handleAddQuantity = async () => {
    if (!selected || selected.length === 0) {
      alert("Please select the options you want to set the price for");
      return;
    }
    if (quantity === "" || Number(quantity) < 0 || isNaN(Number(quantity))) {
      alert("Please enter a valid price");
      return;
    }

    try {
      console.log("We are setting a quantity for an item: ");
      console.log("the itemComponentID is: " + itemComponentID);
      console.log("the selected is: ");
      console.log(selected);
      console.log("the quantity_value is: " + quantity);

      const response = await fetch(`${backendUrl}/setQuantity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID,
          selected,
          quantity_value: Number(quantity),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error setting the quantity:", data.message);
        alert("Failed to set the quantity");
        return;
      }

      const newRow = { selected: { ...selected }, quantity_value: Number(quantity) };
      const sameSelection = (a, b) =>
        JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

      setQuantities((prev) => {
        const exists = prev.some((p) => sameSelection(p.selected, newRow.selected));
        return exists
          ? prev.map((p) => (sameSelection(p.selected, newRow.selected) ? newRow : p))
          : [...prev, newRow];
      });

      console.log("The quantity was set successfully");
      alert("The quantity was set successfully");
    } catch (err) {
      console.log("There was an error setting the quantity:", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    console.log("the quantities are:");
    console.log(quantities);
  }, [quantities]);

  useEffect(() => {
    console.log("The currentQuantity is: ");
    console.log(currentQuantity);
  });

  // =============================================================================
  // Cart
  // =============================================================================

  const [cartItems, setCartItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const groupedByEmail = cartItems.reduce((groups, item) => {
    (groups[item.email] = groups[item.email] || []).push(item);
    return groups;
  }, {});

  const getCartItems = async () => {
    console.log("The getCartItems function was entered");
    try {
      const response = await fetch(`${backendUrl}/getCartItems`, {
        method: "GET",
        credentials: "include",
      });
      const data = await response.json();

      if (!response.ok) {
        console.log("Failed to get the cart items:", data.message);
        setCartItems([]);
        setIsLoading(false);
        console.log("the loading was set to false");
        return;
      }

      console.log("The cart items are:");
      console.log(data.items);
      setCartItems(data.items);
      setIsLoading(false);
      console.log("the loading was set to false");
    } catch (err) {
      console.log("There was an error getting the cart items:", err);
    }
  };

  const handleDeleteOneElement = async (userEmail, productName, selected) => {
    if (!window.confirm(`Delete ${productName} from ${userEmail}'s cart?`)) {
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/deleteOneCartItem`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: userEmail,
          name: productName,
          selected: selected,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the cart item:", data.message);
        alert("Failed to delete the product");
        return;
      }

      // Remove only the matching item from the local cartItems state.
      setCartItems((prev) =>
        prev.filter(
          (item) =>
            !(
              item.email === userEmail &&
              item.name === productName &&
              JSON.stringify(Object.entries(item.selected || {}).sort(([a], [b]) => a.localeCompare(b))) ===
                JSON.stringify(Object.entries(selected || {}).sort(([a], [b]) => a.localeCompare(b)))
            ),
        ),
      );

      console.log("The cart item was deleted successfully");
      alert("The product was deleted successfully");
    } catch (err) {
      console.log("There was an error deleting the cart item:", err);
      alert("Could not reach the server");
    }
  };

  const handleDeleteUserProducts = async (userEmail, userName) => {
    if (!window.confirm(`Delete all products for ${userName}?`)) return;

    try {
      const response = await fetch(`${backendUrl}/deleteUserCartItems`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: userEmail }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Error deleting the user's products:", data.message);
        alert("Failed to delete the products");
        return;
      }

      // Remove that user's items locally; their table disappears on re-render
      setCartItems((prev) => prev.filter((item) => item.email !== userEmail));
      console.log("The products were deleted successfully");
      alert("The products were deleted successfully");
    } catch (err) {
      console.log("There was an error deleting the user's products:", err);
      alert("Could not reach the server");
    }
  };

  useEffect(() => {
    if (page_id === 17 && email) {
      getCartItems();
    }
  }, [page_id, email]);

  // =============================================================================
  // What the page displays
  // =============================================================================

  return (
    <div ref={containerRef}>
      {/* ---------- Result of the sign up ---------- */}
      {signUpResult && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(0,0,0,0.6)",
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              color: "black",
              padding: "2rem",
              borderRadius: "10px",
              maxWidth: "400px",
              textAlign: "center",
            }}
          >
            <h2>{signUpResult.success ? "Welcome!" : "Sign up not completed"}</h2>
            <p>{signUpResult.text}</p>
            <button
              type="button"
              onClick={() => {
                setSignUpResult(null);
                if (signUpResult.success) navigate(-1);
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}
      {/* ---------- Header ---------- */}
      {page_id !== 2 && (
        <Page
          page_id={2}
          name="header"
          refreshPages={refreshPages}
          innerGlobalZIndex={innerGlobalZIndex}
          setInnerGlobalZIndex={setInnerGlobalZIndex}
          nameOfTheUser={nameOfTheUser}
          setNameOfTheUser={setNameOfTheUser}
          isAdmin={isAdmin}
          setIsAdmin={setIsAdmin}
        />
      )}
      {/* ---------- Adding a new element ---------- */}
      {!createComponentPage && (
        <AddOptions
          setType={setType}
          addButtonPressed={addButtonPressed}
          setAddButtonPressed={setAddButtonPressed}
          setCreateComponentPage={setCreateComponentPage}
        />
      )}
      {createComponentPage && (
        <AddElementPage
          page_name={name}
          page_id={page_id}
          setCreatePressed={setCreatePressed}
          type={type}
          setAddButtonPressed={setAddButtonPressed}
          setCreateComponentPage={setCreateComponentPage}
          setIsCreateComponent={setIsCreateComponent}
        />
      )}
      <div
        className={
          page_id === 2
            ? "header"
            : `home-page ${addButtonPressed ? "blur" : createComponentPage ? "hidden" : ""}`
        }
        style={{
          backgroundColor:
            (console.log("yo yo the backgroundColor is: " + backgroundColor), `${backgroundColor}`), //here I tried to put a color instead of this and still didn't work
          backgroundImage: appliedBackgroundImage ? `url(${appliedBackgroundImage})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            ...(page_id !== 2 && { marginTop: "200px" }),
          }}
        >
          {/* ---------- Home page: lists for the admin (users, pages, item types) ---------- */}
          {page_id === 1 && isAdmin && (
            <>
              <div
                style={{
                  position: "absolute",
                  top: "400px",
                  marginLeft: "800px",
                  display: "flex",
                  gap: "10px",
                  zIndex: 9999,
                }}
              >
                <div>
                  <button
                    className="displayThings"
                    onClick={async () => {
                      if (isDisplayUsers) {
                        setIsDisplayUsers(false);
                        setShowTheUsersText("List the users");
                      } else {
                        const result = await getUsers();
                        if (result) setUsers(result);
                        setIsDisplayUsers(true);
                        setShowTheUsersText("Hide the users");
                      }
                    }}
                  >
                    {showTheUsersText}
                  </button>
                  {isDisplayUsers && (
                    <div>
                      <table
                        style={{ backgroundColor: "white", border: "5px solid black", position: "relative" }}
                      >
                        <thead>
                          <tr>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Name</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Email</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}></th>
                          </tr>
                        </thead>
                        <tbody className="listingUsers">
                          {users.map((user) => (
                            <tr key={user.email}>
                              <td>{user.nameOfTheUser}</td>
                              <td>{user.email}</td>
                              <td>
                                {!user.isadmin && (
                                  <button
                                    onClick={() => {
                                      makeAdmin(user.email);
                                    }}
                                  >
                                    Make admin
                                  </button>
                                )}
                                {user.isadmin && <p>This user is an admin</p>}
                              </td>
                              <td>
                                <button onClick={() => deleteAccount(user.email, user.nameOfTheUser)}>
                                  Delete Account
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <div>
                  <button
                    className="displayThings"
                    onClick={() => {
                      if (isDisplayPages === false) {
                        setIsDisplayPages(true);
                        setShowThePagesText("Hide the names of the pages");
                      } else {
                        setIsDisplayPages(false);
                        setShowThePagesText("Display the names of the pages");
                      }
                    }}
                  >
                    {showThePagesText}
                  </button>
                  {isDisplayPages && (
                    <table style={{ backgroundColor: "white", border: "5px solid black" }}>
                      <thead>
                        <tr>
                          <th style={{ border: "2px solid black", padding: "8px" }}>Name</th>
                          <th style={{ border: "2px solid black", padding: "8px" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagesList.map((page) => (
                          <tr key={page.name}>
                            <td style={{ border: "2px solid black", padding: "8px" }}>
                              {page.name === "/" ? "HomeScreen" : page.name}
                            </td>
                            <td style={{ border: "2px solid black", padding: "8px" }}>
                              <button onClick={() => handleDeletePage(page.name)}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div>
                  <button
                    className="displayThings"
                    onClick={() => {
                      if (isDisplayTypes === false) {
                        setIsDisplayTypes(true);
                        setShowTheItemTypesText("Hide the names of the types");
                      } else {
                        setIsDisplayTypes(false);
                        setShowTheItemTypesText("Display the names of the types");
                      }
                    }}
                  >
                    {showTheItemTypesText}
                  </button>
                  {isDisplayTypes && (
                    <table style={{ backgroundColor: "white", border: "5px solid black" }}>
                      <thead>
                        <tr>
                          <th style={{ border: "2px solid black", padding: "8px" }}>Name</th>
                          <th style={{ border: "2px solid black", padding: "8px" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {arrayItemTypes.map((type) => (
                          <tr key={type}>
                            <td style={{ border: "2px solid black", padding: "8px" }}>{type}</td>
                            <td style={{ border: "2px solid black", padding: "8px" }}>
                              {console.log("The value of type is: " + type)}
                              <button onClick={() => handleDeleteItemType(type)}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          )}
          {/* ---------- Item page: admin settings (name, type, properties, options) ---------- */}
          {page_id === 10 && isAdmin && (
            <div className="propertiesOfItem">
              {isAdmin && (
                <>
                  <label>
                    Add a title to the Item:
                    <input
                      type="text"
                      value={productName}
                      onChange={(e) => {
                        console.log("The product name that was just set is: " + e.target.value);
                        setProductName(e.target.value);
                      }}
                    ></input>
                    <button
                      style={{ width: "50px" }}
                      onClick={() => {
                        handleSetItemName();
                      }}
                    >
                      OK
                    </button>
                  </label>
                  <br />
                  <br />
                </>
              )}
              <p>What type is the item that you are displaying now?</p>
              <select
                value={typeWeAreDealingWith}
                onChange={(e) => {
                  const newValue = e.target.value;
                  if (newValue === typeWeAreDealingWith) return; // no actual change

                  const confirmChange = window.confirm(
                    "Changing this option will discard the data you've saved. Do you want to continue?",
                  );

                  if (confirmChange) {
                    fetchAndSetProperties(newValue, itemComponentID);
                    setTypeWeAreDealingWith(newValue);
                    setTypeID(newValue);
                  } else {
                    // Reset the select back to the current value
                    e.target.value = typeWeAreDealingWith;
                  }
                }}
              >
                <option value="" disabled>
                  Select a type
                </option>
                {arrayItemTypes.map((item, index) => (
                  <option key={index} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <br />
              <br />
              <div className="decidingWhatToDisplayInItem">
                <button
                  style={{
                    backgroundColor: `${backgroundColorAddPropertyButton}`,
                  }}
                  onClick={() => {
                    if (isProperty === false) {
                      setIsProperty(true);
                      setIsOption(false);
                      setBackgroundColorAddPropertyButton("green");
                      setBackgroundColorAddOptionButton("white");
                    } else {
                      setIsProperty(false);
                      setBackgroundColorAddPropertyButton("white");
                    }
                  }}
                >
                  Add a property
                </button>
                <button
                  style={{
                    backgroundColor: `${backgroundColorAddOptionButton}`,
                  }}
                  onClick={() => {
                    if (!isOption) {
                      setIsOption(true);
                      setIsProperty(false);
                      setBackgroundColorAddOptionButton("green");
                      setBackgroundColorAddPropertyButton("white");
                    } else {
                      setIsOption(false);
                      setBackgroundColorAddOptionButton("white");
                    }
                  }}
                >
                  Add options for properties
                </button>
              </div>
              {isProperty && (
                <form onSubmit={handleAddProperty}>
                  <p>The type we are dealing with now is: {typeWeAreDealingWith}</p>
                  <p>What properties do you want to add for this item?</p>
                  <label>
                    Add property:
                    <input
                      type="text"
                      value={propertyName}
                      onChange={(e) => {
                        console.log("The property name that was just set is: " + e.target.value);
                        setPropertyName(e.target.value);
                      }}
                    ></input>
                  </label>
                  <br />
                  <br />
                  <label>
                    Is this property a text or a number (e.g. Weight, color,...):
                    <select
                      value={propertyType}
                      onChange={(e) => {
                        console.log("The property type that was just set is: " + e.target.value);
                        setPropertyType(e.target.value);
                      }}
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                    </select>
                  </label>
                  <br />
                  <br />
                  <label>
                    Add a Unit of measurement:
                    <input
                      type="text"
                      value={unitOfMeasurement}
                      onChange={(e) => {
                        console.log("The unit of measurement that was just set is: " + e.target.value);
                        setUnitOfMeasurement(e.target.value);
                      }}
                    ></input>
                  </label>
                  <br />
                  <br />

                  <br />
                  <br />
                  <button type="submit">Submit Property</button>
                </form>
              )}

              {isOption && (
                <div>
                  {properties.map((property, index) => (
                    <div key={index}>
                      <div style={{ marginBottom: "10px", display: "flex", alignItems: "center" }}>
                        <p>Add an option for ➡️ </p>
                        {property.property}:
                        <input
                          value={options[index] || ""}
                          onChange={(e) => handleOptionChange(index, e.target.value)}
                          type={property.datatype === "number" ? "number" : "text"}
                        />
                        {property.unitOfMeasurement && <span> {property.unitOfMeasurement}</span>}
                        <button
                          onClick={(e) => {
                            addOptionToProperty(itemComponentID, property.property, options[index], index);
                          }}
                          style={{
                            marginLeft: "10px",
                            height: "29px",
                            fontSize: "12px",
                          }}
                        >
                          OK
                        </button>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <p>Delete an option for ➡️ </p>
                        {property.property}:
                        <select
                          style={{ width: "50px" }}
                          value={optionsToBeDeleted[index] || ""}
                          onChange={(e) => handleOptionToDeleteChange(index, e.target.value)}
                        >
                          {property.options.map((opt, optIndex) => (
                            <option key={optIndex} value={opt} style={{ fontSize: "18px" }}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <button
                          style={{
                            fontSize: "20px",
                            backgroundColor: "rgb(212, 39, 39)",
                            width: "50px",
                            height: "35px",
                            marginLeft: "10px",
                          }}
                          onClick={() => {
                            handleDeleteOption(index, property.property);
                          }}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* ---------- Item page: images, options, price and quantity ---------- */}
          {page_id === 10 && (
            <div
              style={{
                display: "flex",
                ...(!isAdmin && { flex: 1, justifyContent: "center" }),
                marginUp: "0 auto",
                marginBottom: "0 auto",
                marginRight: "0 auto",
              }}
            >
              {images.length > 0 && (
                <div>
                  <ImageCarousel
                    images={images}
                    setImages={setImages}
                    itemId={itemComponentID}
                    properties={properties}
                    selectedOptions={selectedOptions}
                    isAdmin={isAdmin}
                    setSelected={setSelected}
                    currentPrice={getCurrentPrice()}
                    currentQuantity={currentQuantity}
                    email={email}
                    nameOfTheUser={nameOfTheUser}
                    itemName={itemName}
                  />
                </div>
              )}
              {images.length === 0 && (
                <div>
                  <h1>No images to display</h1>
                  <p>PRICE: {getCurrentPrice() ?? "-"}</p>
                </div>
              )}
              <div className="itemPropertiesDisplay">
                {properties.map((property, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      marginBottom: "12px",
                    }}
                  >
                    {isAdmin && (
                      <button onClick={() => handleDeleteProperty(property.property, itemComponentID)}>
                        🗑️
                      </button>
                    )}
                    <span style={{ minWidth: "100px", fontWeight: "bold" }}>{property.property}:</span>

                    <select
                      value={selectedOptions[index] || ""}
                      onChange={(e) => handleSelectChange(index, e.target.value)}
                    >
                      <option value="" disabled>
                        Select {property.property}
                      </option>
                      {property.options.map((opt, optIndex) => (
                        <option key={optIndex} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>

                    {property.unitOfMeasurement && (
                      <span style={{ color: "gray" }}>{property.unitOfMeasurement}</span>
                    )}
                  </div>
                ))}
                {isAdmin && (
                  <div
                    style={{
                      fontSize: "20px",
                      fontWeight: "bold",
                    }}
                  >
                    <p>Set the price for these selected options</p>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                      }}
                    ></input>
                    <button style={{ backgroundColor: "green" }} onClick={handleAddPrice}>
                      Set the price
                    </button>
                    <p>Set the quantity for these selected options</p>
                    <input
                      type="number"
                      value={quantity}
                      onChange={(e) => {
                        setQuantity(e.target.value);
                      }}
                    ></input>

                    <button
                      style={{
                        marginLeft: "5px",
                        backgroundColor: "green",
                      }}
                      onClick={handleAddQuantity}
                    >
                      Set the quantity
                    </button>
                    <p>
                      Add an image to the list of images that you want to display when we are in this Item
                    </p>
                    <div className="addImageToItem">
                      <button type="button" onClick={() => itemCameraInputRef.current.click()}>
                        Take Picture
                      </button>
                      <input
                        ref={itemCameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: "none" }}
                        onClick={(e) => {
                          e.target.value = "";
                        }}
                        onChange={handleItemImageChange}
                      />
                      <button type="button" onClick={handleItemImageUploadClick}>
                        Upload Image
                      </button>
                      <input
                        ref={itemImageInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleItemImageChange}
                      />
                    </div>

                    {itemImagePreview && (
                      <div>
                        <img src={itemImagePreview} alt="Item preview" className="imagePreview" />

                        <div
                          style={{
                            display: "flex",
                            gap: "10px",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setItemImagePreview(null);
                              setItemImageFile(null);
                              setSmallProperty("");
                              setCorrespondingOption("");
                              if (itemImageInputRef.current) itemImageInputRef.current.value = "";
                            }}
                          >
                            Remove Image
                          </button>
                          <button
                            style={{
                              backgroundColor: "lightblue",
                            }}
                            onClick={() => {
                              handleAddItemImageToList();
                            }}
                          >
                            Add image to the list
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- Cart page ---------- */}
          {page_id === 17 && email && (
            <div
              style={{
                width: "100%", //how to put this div at the top of the page?
                fontSize: "30px",
                flexDirection: "column",
                alignItems: "center",
                display: "flex",
                ...(!isAdmin && { flex: 1, justifyContent: "center" }),
              }}
            >
              {isAdmin && <h2>Products for all the users</h2>}
              {isLoading ? (
                <h1>Loading...</h1>
              ) : cartItems.length === 0 ? (
                <p>No products to display</p>
              ) : (
                <>
                  {Object.entries(groupedByEmail).map(([userEmail, rows]) => (
                    <>
                      <h3>Products for {rows[0].nameoftheuser}</h3>
                      <table
                        key={userEmail}
                        style={{ width: "fit-content", backgroundColor: "white", border: "5px solid black" }}
                      >
                        {console.log("The userEmail is: " + userEmail)}
                        <thead>
                          <tr>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Name</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Email</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Product name</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Details</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Price</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}>Quantity</th>
                            <th style={{ border: "2px solid black", padding: "8px" }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((item, index) => (
                            <tr key={index}>
                              <td style={{ border: "2px solid black", padding: "8px" }}>
                                {item.nameoftheuser}
                              </td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>{item.email}</td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>{item.name}</td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>
                                {Object.entries(item.selected || {})
                                  .map(([key, value]) => `${key}: ${value}`)
                                  .join(", ")}
                              </td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>{item.price} $</td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>{item.quantity}</td>
                              <td style={{ border: "2px solid black", padding: "8px" }}>
                                <button
                                  style={{
                                    width: "100px",
                                    height: "50px",
                                    fontSize: "30px",
                                  }}
                                  onClick={() => {
                                    handleDeleteOneElement(userEmail, item.name, item.selected);
                                  }}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <td
                              colSpan={4}
                              style={{
                                border: "2px solid black",
                                padding: "8px",
                                fontWeight: "bold",
                                textAlign: "right",
                              }}
                            >
                              Total
                            </td>
                            <td style={{ border: "2px solid black", padding: "8px", fontWeight: "bold" }}>
                              {rows.reduce((sum, item) => sum + Number(item.price || 0), 0).toFixed(2)} $
                            </td>
                            <td style={{ border: "2px solid black", padding: "8px", fontWeight: "bold" }}>
                              {rows.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={5} style={{ textAlign: "center", padding: "8px" }}>
                              <button
                                style={{
                                  height: "40px",
                                  fontSize: "20px",
                                  fontWeight: "bold",
                                }}
                                onClick={() => {
                                  handleDeleteUserProducts(userEmail, rows[0].nameoftheuser);
                                }}
                              >
                                Delete products for {rows[0].nameoftheuser}
                              </button>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </>
                  ))}
                </>
              )}
            </div>
          )}

          <div>
            {/* ---------- Components of the page ---------- */}
            {components.map((component) => {
              console.log("The specs are: ");
              console.log(component.specs);
              if (
                ((component.component_id !== 519 && component.component_id !== 502) ||
                  nameOfTheUser === "The user is logged out") &&
                ((component.component_id !== 521 && component.component_id !== 522) ||
                  nameOfTheUser !== "The user is logged out")
              )
                return (
                  <Component //here i need you to edit if the component_id={503} margin right the most right of the screen by 15px
                    key={component.component_id}
                    page_id={page_id}
                    component_id={component.component_id}
                    specs={component.specs}
                    buttonFunctionality={component.buttonFunctionality}
                    pageToNavigateTo={component.pageToNavigateTo}
                    divHeight={divHeight}
                    divWidth={divWidth}
                    editClicked={editClicked}
                    isInnerComponent={false}
                    innerGlobalZIndex={innerGlobalZIndex}
                    setInnerGlobalZIndex={setInnerGlobalZIndex}
                    setSignInEmail={setSignInEmail}
                    setSignInPassword={setSignInPassword}
                    setDoTheSignIn={setDoTheSignIn}
                    nameOfTheUser={nameOfTheUser}
                    setDoTheLogout={setDoTheLogout}
                    setDoTheSignUp={setDoTheSignUp}
                    isTheLowest={component.isTheLowest}
                    setSignUpUsername={setSignUpUsername}
                    setSignUpEmail={setSignUpEmail}
                    setSignUpPassword={setSignUpPassword}
                    setSignUpPassword2={setSignUpPassword2}
                    signUpEmail={signUpEmail}
                    signUpPassword={signUpPassword}
                    emailErrorMessage={emailErrorMessage}
                    passwordErrorMessage={passwordErrorMessage}
                    setIsAdmin={setIsAdmin}
                    isAdmin={isAdmin}
                    setIsDeleteComponent={setIsDeleteComponent}
                    isPasswordsSame={isPasswordsSame}
                    setDoChangeCredentials={setDoChangeCredentials}
                    setOldPassword={setOldPassword}
                    setProvideNewPassword={setProvideNewPassword}
                    setEmailForForgotPassword={setEmailForForgotPassword}
                  />
                );
            })}
          </div>
          {isAdmin && (
            <div
              style={{
                backgroundColor: "white",
                padding: page_id !== 2 ? "2rem" : "0.5rem",
                width: "280px",
                height: page_id === 2 ? "135px" : "",
                margin: page_id === 2 ? "0 auto" : "0 0 0 auto",
                top: 0,
                left: 0,
                zIndex: 9999,
              }}
            >
              {/* ---------- Admin tools: add, edit, new page, background ---------- */}
              <div className="button-row">
                <button
                  onClick={() => {
                    setAddButtonPressed(true);
                  }}
                  className="btn btn-add"
                >
                  <Plus size={18} />
                  Add
                </button>

                <button
                  onClick={() => {
                    console.log("The edit button was pressed");
                    setEditClicked(!editClicked ? true : false);
                  }}
                  className={`btn btn-edit${editClicked ? "-pressed" : ""}`}
                >
                  <Pencil size={18} />
                  Edit
                </button>
              </div>
              <div
                style={{
                  textAlign: "center",
                }}
              >
                <br />
                {page_id !== 2 && isAdmin && (
                  <button
                    style={{
                      fontWeight: "bold",
                      fontSize: "20px",
                      border: "2px solid black",
                    }}
                    onClick={() => {
                      stepDownAsAnAdmin(email);
                    }}
                  >
                    Step down as an Admin
                  </button>
                )}
                <form onSubmit={handleAddPage}>
                  {page_id !== 2 && <h4>Add a New Page</h4>}
                  {page_id === 2 && <br />}
                  {page_id !== 2 && (
                    <input
                      placeholder="name of the page"
                      onChange={(e) => {
                        setNewPageName(e.target.value);
                      }}
                    ></input>
                  )}
                  {page_id === 2 && (
                    <input
                      placeholder="Add a new page"
                      onChange={(e) => {
                        setNewPageName(e.target.value);
                      }}
                    ></input>
                  )}
                  <button type="submit">OK</button>
                </form>
                <br />
                {page_id === 2 && (
                  <label>
                    Choose Background Color:
                    <input
                      type="color"
                      onChange={(e) => {
                        const color = e.target.value;
                        setBackgroundColor(e.target.value);
                        setBackgroundIsImage(false);
                        handleChangeColor(color);
                        setAppliedBackgroundImage("");
                      }}
                    />
                  </label>
                )}

                <br />
                <br />
                {page_id !== 2 && (
                  <>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "20px",
                        border: "2px solid black",
                        padding: "2rem",
                      }}
                    >
                      <label>
                        Choose Background Color:
                        <input
                          type="color"
                          onChange={(e) => {
                            console.log("I am in Page.jsx the chosen color is: " + e.target.value);
                            const color = e.target.value;
                            setBackgroundColor(e.target.value);
                            setBackgroundIsImage(false);
                            handleChangeColor(color);
                            setAppliedBackgroundImage("");
                          }}
                        />
                      </label>

                      {/* Camera Button */}
                      <button className="cameraButton" onClick={handleCameraClick}>
                        📸 Take Picture
                      </button>
                      <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: "none" }}
                        onClick={(e) => {
                          e.target.value = "";
                        }}
                        onChange={handleImageChange}
                      />
                      <label className="uploadButton">
                        Upload Image
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={handleImageChange}
                        />
                      </label>
                      {imagePreview && (
                        <div>
                          <img src={imagePreview} alt="Product Preview" className="imagePreview" />
                          <button
                            onClick={() => {
                              setImagePreview(null);
                              if (fileInputRef.current) fileInputRef.current.value = "";
                            }}
                          >
                            Remove Image
                          </button>
                          <button
                            style={{
                              marginLeft: "10px",
                            }}
                            onClick={() => {
                              handleBackgroundImage();
                            }}
                          >
                            Set as Background Image
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
              <div></div>
              {/* ---------- Home page: add an item type (admin) ---------- */}
              {page_id === 1 && (
                <form onSubmit={handleItemType} className="handleItemTypeClass">
                  <p>Now I need you to provide me with types of items you want to display</p>
                  <label>
                    Enter the type of the item you want to add:
                    <input
                      value={itemType}
                      onChange={(e) => {
                        console.log("The value of e.target.value is: " + e.target.value);
                        setItemType(e.target.value);
                      }}
                      type="text"
                    />
                  </label>
                  <button type="submit">Add Item Type</button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
